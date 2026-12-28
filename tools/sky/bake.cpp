// Son Vapur, offline upper-hemisphere cloud transport. C++17, no dependencies.
// Coordinates are kilometres, Y up. The camera is at sea level facing +Z.
// A packed texel stores opacity, sunlight and sky fill, all linear. Colour,
// extinction through the foreground air and the sun's phase function are
// computed in the game. See docs/GOKYUZU.md for references and build steps.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>

namespace {
struct V {
  float x, y, z;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator*(float t) const { return {x * t, y * t, z * t}; }
};
float sat(float x) { return std::clamp(x, 0.f, 1.f); }
float ease(float x) {
  x = sat(x);
  return x * x * (3 - 2 * x);
}
float mix(float a, float b, float t) { return a + (b - a) * t; }
float hash(uint32_t x) {
  x ^= x >> 16;
  x *= 0x7feb352du;
  x ^= x >> 15;
  x *= 0x846ca68bu;
  x ^= x >> 16;
  return (x >> 8) * (1.f / 16777216);
}
constexpr int N = 128;
constexpr float pi = 3.14159265f;
struct Noise {
  float data[N * N * N];
  int index(int i, int j, int k) const {
    return (i & 127) + N * ((j & 127) + N * (k & 127));
  }
  float sample(V p) const {
    int i = floorf(p.x), j = floorf(p.y), k = floorf(p.z);
    float a = p.x - i, b = p.y - j, c = p.z - k;
    auto row = [&](int y, int z) {
      return mix(data[index(i, y, z)], data[index(i + 1, y, z)], a);
    };
    return mix(mix(row(j, k), row(j + 1, k), b),
               mix(row(j, k + 1), row(j + 1, k + 1), b), c);
  }
} value, cells;

// Each cell owns one feature point. Periodicity is required on every axis.
void prepare() {
  for (int k = 0; k < N; k++)
    for (int j = 0; j < N; j++)
      for (int i = 0; i < N; i++) {
        int idx = value.index(i, j, k);
        value.data[idx] = hash(idx + 103u);
        float best = 2;
        for (int z = -1; z <= 1; z++)
          for (int y = -1; y <= 1; y++)
            for (int x = -1; x <= 1; x++) {
              int h = 3 * ((((k / 8 + z) & 15) * 16 + ((j / 8 + y) & 15)) * 16 +
                           ((i / 8 + x) & 15));
              float dx = (i % 8) * .125f - x - hash(h),
                    dy = (j % 8) * .125f - y - hash(h + 1),
                    dz = (k % 8) * .125f - z - hash(h + 2);
              best = std::min(best, dx * dx + dy * dy + dz * dz);
            }
        cells.data[idx] = sqrtf(best);
      }
}
struct Layer {
  V origin;
  float base, thickness, cover, scale, elevation;
  bool cumulus, offshore;
};
constexpr Layer layers[] = {
    {{4.2f, 17, 1.1f}, 1.22f, 2.23f, .55f, .65f, .36f, false, true},
    {{44, 11, 7.1f}, 1.65f, 2.86f, .43f, .51f, .53f, true, true},
    {{11, 34, 23}, .97f, 1.35f, .66f, .84f, .23f, false, false},
};
float density(const Layer &layer, V p, bool detail) {
  float h = (p.y - layer.base) / layer.thickness;
  if (h < 0 || h > 1)
    return 0;
  V q = p * layer.scale + layer.origin;
  V field = {q.x * .49f, layer.origin.y, q.z * .37f};
  float weather = .58f * value.sample(field) +
                  .28f * value.sample(field * 2.49f) +
                  .14f * value.sample(field * 5.22f);
  // Drier air offshore opens irregular breaks instead of a continuous
  // band of cloud tangent to the rooftops. Keep the low storm deck.
  if (layer.offshore) {
    float range = sqrtf(p.x * p.x + p.z * p.z);
    float coast = .5f + .25f * sinf(p.x * .53f + p.z * .26f + 1.f) +
                  .25f * sinf(p.z * .76f - .19f * p.x);
    if (layer.cumulus)
      weather -= (.049f + .21f * ease(coast)) *
                 ease((range - (4.6f + 2.1f * coast)) * .13f);
    else
      weather -= (.17f + .48f * ease(coast)) *
                 ease((range - (2.99f + 2.3f * coast)) * .205f);
  }
  float mass = sat(2.82f * (weather + layer.cover - 1) + .52f);
  float profile =
      ease((.39f + .68f * mass - h) * 2.46f) * ease((h + .045f) * 6.86f);
  float body = .74f * mass + .57f * profile - .49f;
  // Break up a cumulus bank with long horizontal pockets of dry air.
  if (layer.cumulus) {
    V dry = {q.x * 1.52f, q.y * 6.38f, q.z * 2.71f};
    body += .52f * (value.sample(dry) - .54f);
    q.x += .24f * h + .088f * value.sample(dry * 1.85f);
    q.y += .091f * (weather - .5f);
  }
  if (body < .07f)
    return 0;
  // Warp successive bands so that the toroidal noise never appears on a grid.
  float warp = value.sample(q * 2.11f);
  V s = q + V{warp * .32f, warp * .156f, h * .18f};
  body += .37f * (value.sample(s * 1.84f) - .5f);
  body -= .59f * cells.sample(s * 7.3f) + .26f * cells.sample(s * 16.81f);
  if (body < -.04f)
    return 0;
  body -= .13f * cells.sample(s * 39.8f);
  if (detail) {
    body += .13f * (value.sample(s * 20.4f) - .5f);
    body -= .084f * cells.sample(s * 93.4f) + .04f * cells.sample(s * 247.f);
    body += .062f * (value.sample(s * 65.f) - .5f) +
            .037f * (value.sample(s * 140.f) - .5f);
  } else
    body -= .064f;
  return sat(body * 4.55f) * ease(h * 13) * ease((1 - h) * 6);
}
V integrate(const Layer &layer, V d, float jitter) {
  if (d.y < .025f)
    return {};
  V sun = {0, sinf(layer.elevation), cosf(layer.elevation)};
  float start = layer.base / d.y;
  float end = std::min(41.f, (layer.base + layer.thickness) / d.y);
  float step = std::max(.018f, (end - start) / 188.f);
  float trans = 1, lit = 0, fill = 0;
  for (float t = start + jitter * step; t < end && trans > .006f; t += step) {
    V pos = d * t;
    float rho = density(layer, pos, true);
    if (rho <= 0)
      continue;
    // Nested short rays estimate self-shadowing and light entering from above.
    float shadow = 0, length = .044f, dist = .018f;
    for (int j = 0; j < 9 && shadow < 1.66f; j++) {
      shadow += density(layer, pos + sun * dist, false) * length;
      dist += length * 1.27f;
      length *= 1.52f;
    }
    float top = .19f * density(layer, pos + V{0, .102f, 0}, false) +
                .42f * density(layer, pos + V{0, .38f, 0}, false) +
                .71f * density(layer, pos + V{0, .94f, 0}, false);
    float h = (pos.y - layer.base) / layer.thickness;
    float w = trans * (1 - expf(-rho * step * 8.84f));
    lit += w * (.67f * expf(-shadow * 8.1f) + .24f * expf(-shadow * 2.24f) +
                .09f * expf(-shadow * .65f));
    fill += w * (.55f * expf(-top * 2.9f) + .38f * h + .07f);
    trans -= w;
  }
  return {1 - trans, lit, fill};
}
} // namespace
int main(int argc, char **argv) {
  if (argc < 4)
    return 1;
  int id = atoi(argv[1]), w = atoi(argv[2]), h = atoi(argv[3]);
  if (id < 0 || id > 2 || w < 32 || h < 8 || w > 8192 || h > 4096)
    return 1;
  prepare();
  std::vector<uint8_t> out(w * h * 3);
  std::atomic<int> line = 0;
  auto worker = [&]() {
    for (;;) {
      int y = line++;
      if (y >= h)
        return;
      float alt = powf((h - y - .5f) / h, 1.f / .70f) * pi * .5f;
      for (int i = 0; i < w; i++) {
        float a = ((i + .5f) / w - .5f) * 2 * pi;
        V d = {sinf(a) * cosf(alt), sinf(alt), cosf(a) * cosf(alt)};
        int at = y * w + i;
        V result = integrate(layers[id], d, .3f + .4f * hash(at));
        out[at * 3] = roundf(255 * sat(result.x));
        out[at * 3 + 1] = roundf(255 * sat(result.y));
        out[at * 3 + 2] = roundf(255 * sat(result.z));
      }
    }
  };
  std::vector<std::thread> threads;
  for (int i = 0; i < 6; i++)
    threads.emplace_back(worker);
  for (auto &t : threads)
    t.join();
  return fwrite(out.data(), 1, out.size(), stdout) == out.size() ? 0 : 1;
}
