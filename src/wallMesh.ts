import * as T from 'three'

// Local +Z faces the street. Pin the outside edges to the adjoining
// panels. Put most of the vertices on the visible side and keep the
// sealed back at two triangles, regardless of the quality setting.
export function wallMesh(quality: number, narrow = false) {
  const cols = (narrow ? [4, 6, 8] : [10, 18, 28])[quality]
  const rows = [6, 10, 16][quality]
  const g = new T.BoxGeometry(1, 1, 1, cols, rows, 1)
  const { position: p, normal, uv } = g.attributes
  const back = g.groups[5]
  const indices = Array.from(g.index!.array.slice(0, back.start))
  const start = g.index!.getX(back.start)
  const lower = start + rows * (cols + 1)
  indices.push(start, lower, start + cols, lower, lower + cols, start + cols)
  g.clearGroups()
  g.setIndex(indices)
  const edge = (i: number, n: number, margin: number) =>
    i === 0 ? -0.5 : i === n ? 0.5 : ((i - 1) / (n - 2)) * (1 - 2 * margin) - 0.5 + margin
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < 0) continue
    const col = Math.round((p.getX(i) + 0.5) * cols),
      row = Math.round((p.getY(i) + 0.5) * rows)
    const x = edge(col, cols, narrow ? 0.027 : 0.0032),
      y = edge(row, rows, 0.0041)
    const border = !col || col === cols || !row || row === rows
    const chip = Math.sin(col * 13.37 + row * 1.124) * Math.sin(row * 4.325 + col * 3.18)
    const pitted = Math.max(0, chip - 0.62)
    const cut = border ? 0.043 : 0.0018 * (1 + chip) + 0.041 * pitted
    p.setXYZ(i, x, y, 0.5 - cut)
    if (normal.getZ(i) > 0.9) {
      // The masonry shader projects in metres. Negative U flags only the
      // inset vertices for additional displacement from the matching scan.
      uv.setX(i, border ? -8 : -10)
    }
  }
  g.computeVertexNormals()
  g.name = narrow ? 'Jamb' : 'Wall'
  g.userData.wall = true
  return g
}
