// Offline diffuse transport for Son Vapur. Coordinates and colour are linear.
// clang++ -O3 -std=c++17 tools/light/bake.cpp -o /tmp/vapur-light
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <vector>
using namespace std;
struct Vec {
  float x = 0, y = 0, z = 0;
  float operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; }
  Vec operator+(Vec b) const { return {x + b.x, y + b.y, z + b.z}; }
  Vec operator-(Vec b) const { return {x - b.x, y - b.y, z - b.z}; }
  Vec operator*(Vec b) const { return {x * b.x, y * b.y, z * b.z}; }
  Vec operator*(float b) const { return {x * b, y * b, z * b}; }
  float dot(Vec b) const { return x * b.x + y * b.y + z * b.z; }
};
istream &operator>>(istream &f, Vec &p) { return f >> p.x >> p.y >> p.z; }
struct Box {
  Vec lo, hi, paint;
};
struct Lamp {
  Vec p, color;
  float range;
};
struct Ray {
  Vec p, d, inv;
  Ray(Vec o, Vec v)
      : p(o), d(v),
        inv{1 / (v.x + 1e-15f), 1 / (v.y + 1e-15f), 1 / (v.z + 1e-15f)} {}
};
struct Node {
  Box bounds;
  int first, last, left = -1, right = -1;
};
struct Hit {
  float t;
  Vec normal, paint;
};
vector<Node> nodes;
vector<Box> boxes;
vector<Lamp> lamps;
Vec sun, energy, sky;
int build(int first, int last) {
  Vec a{1e5, 1e5, 1e5}, b = a * (-1);
  for (int i = first; i < last; i++) {
    auto &s = boxes[i];
    a = {min(s.lo.x, a.x), min(s.lo.y, a.y), min(s.lo.z, a.z)};
    b = {max(s.hi.x, b.x), max(s.hi.y, b.y), max(s.hi.z, b.z)};
  }
  int index = nodes.size();
  nodes.push_back({{a, b, {}}, first, last});
  if (last - first <= 5)
    return index;
  Vec size = b - a;
  int axis = size.x > size.z ? 0 : 2;
  if (size.y > size[axis])
    axis = 1;
  int mid = (first + last) / 2;
  nth_element(boxes.begin() + first, boxes.begin() + mid, boxes.begin() + last,
              [=](auto &l, auto &r) {
                return l.lo[axis] + l.hi[axis] < r.lo[axis] + r.hi[axis];
              });
  int left = build(first, mid), right = build(mid, last);
  nodes[index].left = left;
  nodes[index].right = right;
  return index;
}
inline float entry(const Ray &r, const Box &b, float maxT, Vec *normal) {
  Vec p = (b.lo - r.p) * r.inv, q = (b.hi - r.p) * r.inv;
  float x = min(p.x, q.x), y = min(p.y, q.y), z = min(p.z, q.z);
  float start = max(x, max(y, z)),
        end = min(max(p.x, q.x), min(max(p.y, q.y), max(p.z, q.z)));
  if (start > maxT || end < max(start, .002f))
    return -1;
  if (!normal)
    return 0;
  if (start <= .002f)
    return -1;
  *normal = start == x   ? Vec{r.d.x > 0 ? -1.f : 1.f, 0, 0}
            : start == y ? Vec{0, r.d.y > 0 ? -1.f : 1.f, 0}
                         : Vec{0, 0, r.d.z > 0 ? -1.f : 1.f};
  return start;
}
bool trace(const Ray &r, int i, Hit &h, bool any = false) {
  auto &n = nodes[i];
  if (entry(r, n.bounds, h.t, nullptr) < 0)
    return false;
  if (n.left >= 0) {
    bool a = trace(r, n.left, h, any);
    if (a && any)
      return true;
    return trace(r, n.right, h, any) || a;
  }
  bool found = false;
  for (int j = n.first; j < n.last; j++) {
    Vec normal;
    float t = entry(r, boxes[j], h.t, &normal);
    if (t < 0)
      continue;
    h = {t, normal, boxes[j].paint};
    found = true;
    if (any)
      return true;
  }
  return found;
}
bool clear(Vec o, Vec dir, float limit) {
  Hit h{limit};
  return !trace({o, dir}, 0, h, true);
}
uint32_t state = 37;
float rnd() {
  state ^= state << 13;
  state ^= state >> 17;
  state ^= state << 5;
  return float(state >> 8) * (1.f / 16777216);
}
Vec sphere(float y, float angle) {
  float s = sqrtf(max(0.f, 1 - y * y));
  return {s * cosf(angle), y, s * sinf(angle)};
}
// One cosine-weighted diffuse continuation at each hit. Direct lights have
// their own visibility rays; direct sky and sun at the probe are excluded.
Vec bounced(Vec origin, Vec dir, float &open) {
  Vec throughput{1, 1, 1}, sum;
  for (int i = 0; i < 3; i++) {
    Hit hit{33};
    if (!trace({origin, dir}, 0, hit)) {
      if (!i) {
        open = 1;
        break;
      }
      return sum + throughput * sky * max(0.f, dir.y);
    }
    Vec n = hit.normal;
    origin = origin + dir * hit.t + n * .009f;
    Vec incoming = sky * (.20f + .20f * n.y);
    float cosSun = n.dot(sun);
    if (cosSun > 0 && clear(origin, sun, 45))
      incoming = incoming + energy * cosSun;
    for (auto &l : lamps) {
      Vec v = l.p - origin;
      float d2 = v.dot(v);
      if (d2 > l.range * l.range || v.dot(n) <= 0 || d2 < .01f)
        continue;
      float d = sqrtf(d2), f = d2 / (l.range * l.range);
      if (!clear(origin, v * (1 / d), d - .035f))
        continue;
      incoming = incoming + l.color * (n.dot(v) / d * (1 - f * f) *
                                       (1 - f * f) / max(.55f, d2));
    }
    throughput = throughput * hit.paint;
    sum = sum + throughput * incoming * .318309886f;
    if (i == 2)
      break;
    Vec u = n + sphere(2 * rnd() - 1, 6.2831853f * rnd());
    dir = u * (1 / sqrtf(max(1e-8f, u.dot(u))));
  }
  return sum;
}
int main(int argc, char **argv) {
  if (argc < 3)
    return 1;
  ifstream f(argv[1]);
  float side;
  int theme, nc, nb, nl;
  if (!(f >> side >> theme >> nc >> nb >> nl >> sun >> energy))
    return 2;
  sky = theme == 1   ? Vec{.65, .81, 1}
        : theme == 4 ? Vec{.62, .71, .85}
        : theme == 0 ? Vec{.08, .12, .22}
                     : Vec{.022, .037, .044};
  vector<Vec> cells(nc);
  float x0 = 1e4, x1 = -1e4, z0 = 1e4, z1 = -1e4;
  Vec ground = theme == 1   ? Vec{.44, .32, .24}
               : theme == 4 ? Vec{.4, .31, .235}
               : theme == 2 ? Vec{.34, .41, .37}
                            : Vec{.18, .23, .25};
  for (auto &p : cells) {
    f >> p.x >> p.z;
    x0 = min(x0, p.x);
    x1 = max(x1, p.x);
    z0 = min(z0, p.z);
    z1 = max(z1, p.z);
    boxes.push_back({p - Vec{side * .501f, .2, side * .501f},
                     p + Vec{side * .501f, 0, side * .501f}, ground});
  }
  for (int j = 0; j < nb; j++) {
    Box b;
    f >> b.lo >> b.hi >> b.paint;
    b.paint = b.paint * .77f + Vec{.083, .083, .083};
    boxes.push_back(b);
  }
  for (int j = 0; j < nl; j++) {
    Lamp l;
    f >> l.p >> l.color >> l.range;
    lamps.push_back(l);
  }
  if (!f)
    return 3;
  build(0, boxes.size());
  constexpr int layers = 5;
  int samples = argc > 3 ? max(8, atoi(argv[3])) : 96;
  float step = side / 6;
  int w = roundf((x1 - x0) / step) + 9, d = roundf((z1 - z0) / step) + 9;
  x0 -= 4 * step;
  z0 -= 4 * step;
  ofstream out(argv[2], ios::binary);
  float header[] = {float(w), float(d), float(layers), x0, z0, step, .18, 1.2};
  out.write(reinterpret_cast<char *>(header), sizeof(header));
  int probes = 0;
  for (int k = 0; k < layers; k++)
    for (int j = 0; j < d; j++)
      for (int i = 0; i < w; i++) {
        Vec p{x0 + step * i, .18f + 1.2f * k, z0 + step * j};
        bool active = false;
        for (Vec c : cells)
          if (abs(p.x - c.x) < side * .67f && abs(p.z - c.z) < side * .67f) {
            active = true;
            break;
          }
        Vec radiance;
        float openness = 0;
        if (active) {
          probes++;
          float angle = rnd() * 6.2831853f;
          for (int s = 0; s < samples; s++) {
            float t = (s + .5f) / samples, open = 0;
            Vec ray =
                sphere(k == 0 ? sqrtf(t) : 2 * t - 1, angle + s * 2.39996323f);
            radiance = radiance + bounced(p, ray, open);
            openness += open;
          }
        }
        auto encode = [=](float v) {
          return uint8_t(roundf(255 * sqrtf(min(1.f, v / samples))));
        };
        uint8_t rgba[] = {encode(radiance.x), encode(radiance.y),
                          encode(radiance.z),
                          uint8_t(roundf(255 * openness / samples))};
        out.write(reinterpret_cast<char *>(rgba), 4);
      }
  cout << argv[2] << " " << probes << " active probes x " << samples
       << " paths, " << boxes.size() << " surfaces, " << nl << " lamps\n";
  return !out;
}
