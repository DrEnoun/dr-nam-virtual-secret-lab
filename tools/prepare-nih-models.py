"""Prepare NIH 3D models for the 3D Bacteria Lab (Microbe Mission bonus).

Not needed to run the game — the finished models are already in data/microbe/models/.
Use it only to rebuild them.

1. Download the original GLB files from NIH 3D into a folder called glb/:
     https://3d.nih.gov/api/files/1121723  -> glb/gram-negative-wall.glb   (3DPX-010751, Public Domain)
     https://3d.nih.gov/api/files/1121744  -> glb/gram-positive-wall.glb   (3DPX-010752, Public Domain)
     https://3d.nih.gov/api/files/2051368  -> glb/coccus-saureus.glb       (3DPX-017981, CC BY 4.0)
     https://3d.nih.gov/api/files/1949609  -> glb/ecoli-jacques.glb        (3DPX-016304, CC BY-SA 4.0)
     https://3d.nih.gov/api/files/1949232  -> glb/vibrio-cholerae.glb      (3DPX-016308, CC BY-SA 4.0)
2. Run from that folder:  python3 prepare-nih-models.py <output folder>   (needs numpy)

What it does:
- coccus: rounds off the flat printing base (every point onto a sphere), diameter 1
- rod (E. coli) and vibrio: rebuilds a smooth surface from the model's own centre line and
  thickness (removes the printed number tags), diameter 1
- cell walls: splits the single mesh into named parts (LPS, membranes, porins, peptidoglycan,
  teichoic acids, proteins) by the size and depth of each piece, so the game can colour and tap them
- writes compact GLB files (KHR_mesh_quantization)
"""
import json, struct, sys, collections
import numpy as np

# ---------------------------------------------------------------- GLB reader
def read(path):
    b=open(path,'rb').read()
    jl=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+jl]); off=20+jl; bl=struct.unpack('<I',b[off:off+4])[0]; BIN=b[off+8:off+8+bl]
    def acc(i):
        a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]
        n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[a['componentType']]
        st=v.get('byteOffset',0)+a.get('byteOffset',0)
        arr=np.frombuffer(BIN,dtype=dt,count=a['count']*n,offset=st).reshape(-1,n) if not v.get('byteStride') else None
        return arr
    p=J['meshes'][0]['primitives'][0]
    pos=acc(p['attributes']['POSITION']); idx=acc(p['indices']).ravel() if 'indices' in p else np.arange(len(pos))
    return J,pos,idx

# ---------------------------------------------------------------- connected pieces
def components(pos,idx):
    key=np.round(pos,2); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel()
    m=inv.max()+1; parent=np.arange(m)
    def find(a):
        r=a
        while parent[r]!=r: r=parent[r]
        while parent[a]!=r: parent[a],a=r,parent[a]
        return r
    for a,b,c in inv[idx.reshape(-1,3)]:
        ra=find(a); parent[find(b)]=ra; parent[find(c)]=ra
    roots=np.array([find(i) for i in range(m)]); return roots[inv]

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'


# ---------------------------------------------------------------- GLB writer
def weld(pos, nrm, idx):
    key = np.concatenate([np.round(pos, 4), np.round(nrm, 2)], axis=1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return pos[first], nrm[first], inv.ravel()[idx]


def write_glb(path, parts, extras=None):
    """parts: list of (name, pos, nrm, idx). Positions in final units."""
    allp = np.concatenate([p[1] for p in parts])
    lo, hi = allp.min(0), allp.max(0)
    ctr = (lo + hi) / 2
    half = (hi - lo).max() / 2 * 1.0001
    q = 32767 / half  # int16 quantization, decoded by node scale
    bin_ = bytearray()
    views, accs, meshes, nodes = [], [], [], []

    def add_view(data, target):
        while len(bin_) % 4: bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(data), 'target': target})
        bin_.extend(data)
        return len(views) - 1

    for name, pos, nrm, idx in parts:
        pos, nrm, idx = weld(pos, nrm, idx)
        qp = np.round((pos - ctr) * q).astype(np.int16)
        qp4 = np.zeros((len(qp), 4), np.int16); qp4[:, :3] = qp
        n = nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
        qn = np.zeros((len(n), 4), np.int8); qn[:, :3] = np.round(n * 127).astype(np.int8)
        it = np.uint16 if len(pos) < 65536 else np.uint32
        vp = add_view(qp4.tobytes(), 34962); views[vp]['byteStride'] = 8
        vn = add_view(qn.tobytes(), 34962); views[vn]['byteStride'] = 4
        vi = add_view(idx.astype(it).tobytes(), 34963)
        accs.append({'bufferView': vp, 'componentType': 5122, 'count': len(pos), 'type': 'VEC3',
                     'min': qp.min(0).tolist(), 'max': qp.max(0).tolist()})
        accs.append({'bufferView': vn, 'componentType': 5120, 'normalized': True, 'count': len(pos), 'type': 'VEC3'})
        accs.append({'bufferView': vi, 'componentType': 5123 if it == np.uint16 else 5125, 'count': int(len(idx)), 'type': 'SCALAR'})
        a = len(accs)
        meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': a - 3, 'NORMAL': a - 2}, 'indices': a - 1}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1})
    root = {'name': 'root', 'children': list(range(len(nodes))), 'scale': [1 / q] * 3, 'translation': ctr.tolist()}
    nodes.append(root)
    J = {'asset': {'version': '2.0', 'generator': 'drnam process.py', 'extras': extras or {}},
         'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
         'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes,
         'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
    js = json.dumps(J, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    while len(bin_) % 4: bin_.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_))
    out += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    open(path, 'wb').write(out)
    print(f'  wrote {path}  {len(out)/1e6:.2f} MB  parts={[p[0] for p in parts]}')


def load(name):
    J, pos, idx = read(f'glb/{name}.glb')
    p = J['meshes'][0]['primitives'][0]
    b = open(f'glb/{name}.glb', 'rb').read()
    # normals: same reader trick
    jl = struct.unpack('<I', b[12:16])[0]; off = 20 + jl; BIN = b[off + 8:]
    a = J['accessors'][p['attributes']['NORMAL']]; v = J['bufferViews'][a['bufferView']]
    nrm = np.frombuffer(BIN, np.float32, a['count'] * 3, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, 3)
    return pos.astype(np.float64).copy(), nrm.astype(np.float64).copy(), idx.astype(np.int64)


def pca_align(pos):
    """Rotate so the longest axis is x, the next is y."""
    c = pos.mean(0); u, s, vt = np.linalg.svd(pos - c, full_matrices=False)
    R = vt  # rows = principal axes
    if np.linalg.det(R) < 0: R[2] *= -1
    return R


def recompute_normals(pos, idx):
    n = np.zeros_like(pos)
    t = idx.reshape(-1, 3)
    fn = np.cross(pos[t[:, 1]] - pos[t[:, 0]], pos[t[:, 2]] - pos[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


# ---------------------------------------------------------------- shapes
def coccus():
    pos, nrm, idx = load('coccus-saureus')
    c = (pos.min(0) + pos.max(0)) / 2
    d = pos - c; r = np.linalg.norm(d, axis=1)
    R = np.percentile(r, 90)
    pos = d / r[:, None] * R / (2 * R)  # every vertex onto a sphere of diameter 1 (removes the flat printing disc)
    nrm = pos / np.linalg.norm(pos, axis=1, keepdims=True)
    print('coccus: radius', R, 'flattened verts', int((r < R * 0.99).sum()))
    write_glb(f'{OUT}/coccus.glb', [('cell', pos, nrm, idx)], {'source': '3DPX-017981'})


def rod():
    pos, nrm, idx = load('rod-ecoli')
    R = pca_align(pos); pos = (pos - pos.mean(0)) @ R.T
    lo, hi = pos.min(0), pos.max(0); c = (lo + hi) / 2; pos -= c
    rad = max(hi[1] - lo[1], hi[2] - lo[2]) / 2; L = (hi[0] - lo[0])
    a = L / 2 - rad  # half length of the straight part
    # make an ideal capsule: snap each vertex onto the capsule surface (rounds the flat printing base)
    cx = np.clip(pos[:, 0], -a, a)
    d = pos - np.stack([cx, np.zeros_like(cx), np.zeros_like(cx)], 1)
    dn = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-12)
    moved = np.abs(np.linalg.norm(d, axis=1) - rad) > rad * 0.03
    pos = np.stack([cx, np.zeros_like(cx), np.zeros_like(cx)], 1) + dn * rad
    pos /= 2 * rad  # diameter 1
    print('rod: L/D', L / (2 * rad), 'snapped verts', int(moved.sum()))
    write_glb(f'{OUT}/rod.glb', [('cell', pos, recompute_normals(pos, idx), idx)], {'source': '3DPX-017980'})


def vibrio():
    pos, nrm, idx = load('vibrio-cholerae')
    R = pca_align(pos); pos = (pos - pos.mean(0)) @ R.T
    # flatten the printed number tag: slice along x, push outliers back to the slice's usual radius
    xs = pos[:, 0]; bins = np.linspace(xs.min(), xs.max(), 121); bi = np.clip(np.digitize(xs, bins) - 1, 0, 119)
    fixed = 0
    for b in range(120):
        m = bi == b
        if m.sum() < 10: continue
        P = pos[m][:, 1:]; cen = (P.min(0) + P.max(0)) / 2; r = np.linalg.norm(P - cen, axis=1); rm = np.percentile(r, 93)
        out = r > rm * 1.04
        if out.any():
            Q = P.copy(); Q[out] = cen + (P[out] - cen) / r[out, None] * rm
            sub = pos[m]; sub[:, 1:] = Q; pos[m] = sub; fixed += int(out.sum())
    thick = np.ptp(pos[:, 2]); pos /= min(thick, np.ptp(pos[:, 1]))
    pos -= (pos.min(0) + pos.max(0)) / 2
    print('vibrio: flattened tag verts', fixed, 'size', np.ptp(pos, 0))
    write_glb(f'{OUT}/vibrio.glb', [('cell', pos, recompute_normals(pos, idx), idx)], {'source': '3DPX-016308'})


def retube(src, out, sid, deg=4, nslice=160, nseg=56):
    pos, nrm, idx = load(src)
    R = pca_align(pos); pos = (pos - pos.mean(0)) @ R.T
    xs = pos[:, 0]; x0, x1 = xs.min(), xs.max()
    edges = np.linspace(x0, x1, nslice + 1); mids = (edges[:-1] + edges[1:]) / 2
    cy, cz, rad = [], [], []
    for i in range(nslice):
        m = (xs >= edges[i]) & (xs <= edges[i + 1])
        P = pos[m][:, 1:]
        if len(P) < 12: cy.append(np.nan); cz.append(np.nan); rad.append(np.nan); continue
        lo = np.percentile(P, 3, axis=0); hi = np.percentile(P, 97, axis=0)
        cy.append((lo[0] + hi[0]) / 2); cz.append((lo[1] + hi[1]) / 2); rad.append(((hi - lo) / 2).mean())
    cy, cz, rad = np.array(cy), np.array(cz), np.array(rad)
    ok = ~np.isnan(cy)
    py = np.polyfit(mids[ok], cy[ok], deg); pz = np.polyfit(mids[ok], cz[ok], deg)
    cy, cz = np.polyval(py, mids), np.polyval(pz, mids)
    rmax = np.median(rad[ok][len(rad[ok]) // 4: -len(rad[ok]) // 4])
    # even thickness with round ends, keeping the model's own length and bend
    body = np.minimum(mids - x0, x1 - mids)
    rad = np.where(body < rmax, np.sqrt(np.maximum(rmax ** 2 - (rmax - body) ** 2, 0)), rmax)
    xs2 = np.concatenate([[x0], mids, [x1]]); cy = np.concatenate([[np.polyval(py, x0)], cy, [np.polyval(py, x1)]]); cz = np.concatenate([[np.polyval(pz, x0)], cz, [np.polyval(pz, x1)]]); rad = np.concatenate([[0], rad, [0]])
    C = np.stack([xs2, cy, cz], 1)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    up = np.array([0, 0, 1.0]); N = np.cross(T, up); N /= np.linalg.norm(N, axis=1, keepdims=True); B = np.cross(T, N)
    a = np.linspace(0, 2 * np.pi, nseg, endpoint=False)
    V = C[:, None, :] + rad[:, None, None] * (np.cos(a)[None, :, None] * N[:, None, :] + np.sin(a)[None, :, None] * B[:, None, :])
    V = V.reshape(-1, 3); n = len(C); F = []
    for i in range(n - 1):
        for j in range(nseg):
            a0 = i * nseg + j; a1 = i * nseg + (j + 1) % nseg; b0 = a0 + nseg; b1 = a1 + nseg
            F += [[a0, b0, a1], [a1, b0, b1]]
    F = np.array(F)
    V /= 2 * rmax; V -= (V.min(0) + V.max(0)) / 2
    print(f'{out}: length/diameter {np.ptp(V[:,0]):.2f}, slices {n}')
    write_glb(f'{OUT}/{out}.glb', [('cell', V, recompute_normals(V, F.ravel()), F.ravel())], {'source': sid})


# ---------------------------------------------------------------- walls
def wall(src, gram, out):
    pos, nrm, idx = load(src)
    comp = components(pos.astype(np.float32), idx)
    tri = idx.reshape(-1, 3); tc = comp[tri[:, 0]]
    groups = collections.defaultdict(list)
    for c in np.unique(tc):
        tm = np.where(tc == c)[0]; v = np.unique(tri[tm]); P = pos[v]
        n = len(tm); ext = np.ptp(P, 0); cz = P[:, 2].mean()
        if ext[0] > 900 or ext[1] > 900: part = 'pg'                       # the big block
        elif gram == '-' and (n <= 6 or (cz < -1290)): part = 'lps'
        elif gram == '+' and cz < -330 and n not in (12,) and not (ext[2] < 135 and cz > -330): part = 'teichoic'
        elif gram == '+' and n <= 14 and cz < -330: part = 'teichoic'
        elif n == 12 and ext[0] < 60: part = 'tail'
        elif ext[2] < 135: part = 'head'
        else: part = 'protein'
        if part in ('head', 'tail', 'protein') and gram == '-':
            part = ('om_' if cz < -560 else 'im_') + part
        groups[part].extend(tm.tolist())
    parts = []
    W = np.ptp(pos[:, 0]); s = 4.0 / W
    for name in sorted(groups):
        tm = np.array(groups[name]); sub = tri[tm]; v, inv = np.unique(sub, return_inverse=True)
        print(f'  {name:12s} tris={len(tm):6d}')
        parts.append((name, pos[v] * s, nrm[v], inv.reshape(-1)))
    write_glb(out, parts, {'gram': gram})


if __name__ == '__main__':
    coccus()
    retube('ecoli-jacques', 'rod', '3DPX-016304', deg=1)
    retube('vibrio-cholerae', 'vibrio', '3DPX-016308')
    print('gram-negative'); wall('gram-negative-wall', '-', f'{OUT}/wall-gram-negative.glb')
    print('gram-positive'); wall('gram-positive-wall', '+', f'{OUT}/wall-gram-positive.glb')
