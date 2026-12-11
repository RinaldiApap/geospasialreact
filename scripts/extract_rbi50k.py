#!/usr/bin/env python3
"""
Extract, deduplicate, simplify, and optimize RBI-50K geospatial layers
from RBI50K_PULAU TALIABU_KUGI50.gdb into lightweight web-ready GeoJSON,
Terrarium RGB DEM PNG tiles (z=8..11), and TypeScript statistics metadata.
"""
import json
import math
import pathlib
import warnings
from typing import Any

import geopandas as gpd
import numpy as np
import pyogrio
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from scipy.spatial import Voronoi, cKDTree
from shapely.geometry import MultiPolygon, Point, Polygon, box, mapping
from shapely.ops import unary_union
from shapely.validation import make_valid

warnings.filterwarnings("ignore")

ROOT = pathlib.Path(__file__).resolve().parent.parent
GDB_PATH = str(ROOT / "RBI50K_PULAU TALIABU_KUGI50.gdb")
OUT_DATA = ROOT / "public" / "data"
OUT_DEM = OUT_DATA / "dem"
OUT_TS = ROOT / "src" / "data" / "taliabuStats.ts"

# UTM Zone 51S for accurate geodesic area/length calculations in Pulau Taliabu (124.3E - 125.4E, 1.5S - 2.1S)
UTM_EPSG = 32751

# Official BPS Kabupaten Pulau Taliabu Dalam Angka reference data per Kecamatan
BPS_KECAMATAN: dict[str, dict[str, Any]] = {
    "Taliabu Barat": {
        "ibukota": "Bobong",
        "luas_bps_km2": 520.77,
        "penduduk": 17023,
        "jumlah_desa": 13,
        "daftar_desa": [
            "Bobong", "Holbota", "Wayo", "Kilong", "Kramat", "Merantijaya",
            "Talo", "Pancuran", "Belo", "Bidei", "Jorjefa", "Limbo", "Limpak"
        ],
        "puskesmas": "Puskesmas Bobong",
        "color": "#0EA5E9",
    },
    "Taliabu Utara": {
        "ibukota": "Gela",
        "luas_bps_km2": 807.85,
        "penduduk": 15210,
        "jumlah_desa": 19,
        "daftar_desa": [
            "Gela", "Airbulan", "Dege", "Minton", "Nunca", "Sahu", "Tikong",
            "Natangkuning", "Padang", "Wahe", "Jorjoga", "London", "Bua",
            "Nunu", "Mananga", "Ufung", "Tanjung Una", "Mabong", "Hai"
        ],
        "puskesmas": "Puskesmas Taliabu Utara (Gela)",
        "color": "#10B981",
    },
    "Lede": {
        "ibukota": "Lede",
        "luas_bps_km2": 162.43,
        "penduduk": 8550,
        "jumlah_desa": 5,
        "daftar_desa": ["Lede", "Balohang", "Langganu", "Todoli", "Tolong"],
        "puskesmas": "Puskesmas Lede",
        "color": "#8B5CF6",
    },
    "Taliabu Selatan": {
        "ibukota": "Pancado",
        "luas_bps_km2": 313.62,
        "penduduk": 8456,
        "jumlah_desa": 9,
        "daftar_desa": [
            "Pancado", "Bahu", "Bapenu", "Galebo", "Kilo",
            "Maluli", "Nggaki", "Nggoli", "Sumbong"
        ],
        "puskesmas": "Puskesmas Pencado",
        "color": "#F59E0B",
    },
    "Taliabu Barat Laut": {
        "ibukota": "Nggele",
        "luas_bps_km2": 188.69,
        "penduduk": 5538,
        "jumlah_desa": 5,
        "daftar_desa": ["Nggele", "Beringin Jaya", "Kasango", "Onemay", "Salati"],
        "puskesmas": "Puskesmas Nggele",
        "color": "#EC4899",
    },
    "Taliabu Timur Selatan": {
        "ibukota": "Losseng",
        "luas_bps_km2": 153.04,
        "penduduk": 5013,
        "jumlah_desa": 9,
        "daftar_desa": [
            "Losseng", "Kawalo", "Waisula", "Belo", "Sofan",
            "Kamaya", "Mantenga", "Waikoka", "Mantara"
        ],
        "puskesmas": "Puskesmas Losseng",
        "color": "#EF4444",
    },
    "Taliabu Timur": {
        "ibukota": "Samuya",
        "luas_bps_km2": 372.38,
        "penduduk": 3632,
        "jumlah_desa": 4,
        "daftar_desa": ["Samuya", "Parigi", "Penu", "Tubang"],
        "puskesmas": "Puskesmas Samuya",
        "color": "#14B8A6",
    },
    "Tabona": {
        "ibukota": "Tabona",
        "luas_bps_km2": 155.52,
        "penduduk": 3563,
        "jumlah_desa": 7,
        "daftar_desa": [
            "Tabona", "Fayaunana", "Habunuha", "Kabunu",
            "Kataga", "Mekarjaya", "Wolio"
        ],
        "puskesmas": "Puskesmas Tabona",
        "color": "#6366F1",
    },
}


def round_coords(obj: Any, decimals: int = 5) -> Any:
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            # Drop Z/M coordinates (keep only [lon, lat])
            return [round(float(obj[0]), decimals), round(float(obj[1]), decimals)]
        return [round_coords(item, decimals) for item in obj]
    return obj


def to_2d_geojson_features(gdf: gpd.GeoDataFrame, prop_cols: list[str], decimals: int = 5) -> dict:
    features = []
    for idx, row in gdf.iterrows():
        geom = row.geometry
        if geom is None or geom.is_empty:
            continue
        geojson_geom = mapping(geom)
        geojson_geom["coordinates"] = round_coords(geojson_geom["coordinates"], decimals)
        props = {}
        for col in prop_cols:
            val = row[col]
            if hasattr(val, "item"):
                val = val.item()
            if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
                val = None
            props[col] = val
        features.append({
            "type": "Feature",
            "id": int(idx) if isinstance(idx, (int, np.integer)) else idx,
            "properties": props,
            "geometry": geojson_geom,
        })
    return {"type": "FeatureCollection", "features": features}


def slugify(text: str) -> str:
    return (
        text.lower()
        .strip()
        .replace(" ", "-")
        .replace("/", "-")
        .replace(".", "")
    )


def ensure_valid(geom):
    if geom is None or geom.is_empty:
        return geom
    if not geom.is_valid:
        return make_valid(geom)
    return geom


def lonlat_to_tile(lon: float, lat: float, z: int) -> tuple[int, int]:
    lat_rad = math.radians(lat)
    n = 2.0 ** z
    x = int((lon + 180.0) / 360.0 * n)
    y = int((1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n)
    return x, y


def tile_to_lonlat_bounds(x: int, y: int, z: int) -> tuple[float, float, float, float]:
    n = 2.0 ** z
    lon_w = x / n * 360.0 - 180.0
    lon_e = (x + 1) / n * 360.0 - 180.0
    lat_n = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    lat_s = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 1) / n))))
    return lon_w, lat_s, lon_e, lat_n


def voronoi_finite_polygons_2d(vor: Voronoi, radius: float = 10.0):
    if vor.points.shape[1] != 2:
        raise ValueError("Requires 2D input")
    new_regions = []
    new_vertices = vor.vertices.tolist()
    center = vor.points.mean(axis=0)
    all_ridges: dict[int, list] = {}
    for (p1, p2), (v1, v2) in zip(vor.ridge_points, vor.ridge_vertices):
        all_ridges.setdefault(p1, []).append((p2, v1, v2))
        all_ridges.setdefault(p2, []).append((p1, v1, v2))

    for p1, region in enumerate(vor.point_region):
        vertices = vor.regions[region]
        if all(v >= 0 for v in vertices):
            new_regions.append(vertices)
            continue
        ridges = all_ridges[p1]
        new_region = [v for v in vertices if v >= 0]
        for p2, v1, v2 in ridges:
            if v2 < 0:
                v1, v2 = v2, v1
            if v1 >= 0:
                continue
            t = vor.points[p2] - vor.points[p1]
            t /= np.linalg.norm(t)
            n = np.array([-t[1], t[0]])
            midpoint = vor.points[[p1, p2]].mean(axis=0)
            direction = np.sign(np.dot(midpoint - center, n)) * n
            far_point = vor.vertices[v2] + direction * radius
            new_region.append(len(new_vertices))
            new_vertices.append(far_point.tolist())
        vs = np.asarray([new_vertices[v] for v in new_region])
        c = vs.mean(axis=0)
        angles = np.arctan2(vs[:, 1] - c[1], vs[:, 0] - c[0])
        new_region = np.array(new_region)[np.argsort(angles)]
        new_regions.append(new_region.tolist())
    return new_regions, np.asarray(new_vertices)


def main():
    OUT_DATA.mkdir(parents=True, exist_ok=True)
    OUT_DEM.mkdir(parents=True, exist_ok=True)
    OUT_TS.parent.mkdir(parents=True, exist_ok=True)

    print("1/7 Reading ADMINISTRASI_AR_50K...")
    adm_raw = pyogrio.read_dataframe(GDB_PATH, layer="ADMINISTRASI_AR_50K")
    adm_raw = adm_raw.drop_duplicates(subset=["NAMOBJ", "SHAPE_Area"]).copy()
    adm_raw["geometry"] = adm_raw["geometry"].apply(ensure_valid)

    # Filter Pulau Taliabu (8 Kecamatan) + keep Area tidak sepakat as sliver if needed, exclude Mangoli Barat
    kec_gdf = adm_raw[adm_raw["NAMOBJ"].isin(BPS_KECAMATAN.keys())].copy()
    taliabu_all = adm_raw[adm_raw["WADMKK"] == "Pulau Taliabu"].copy()
    taliabu_union = ensure_valid(unary_union(taliabu_all.geometry.tolist()))

    print("2/7 Reading SPOTHEIGHT, KONTUR, TOPONIMI, JALAN, SUNGAI, PERMUKIMAN, DANAU, PENUTUPLAHAN...")
    spot = pyogrio.read_dataframe(GDB_PATH, layer="SPOTHEIGHT_PT_50K")
    spot = spot[spot.geometry.within(taliabu_union.buffer(0.01))].copy()

    kontur = pyogrio.read_dataframe(GDB_PATH, layer="KONTUR_LN_50K")
    topo = pyogrio.read_dataframe(GDB_PATH, layer="TOPONIMI_PT_50K")
    topo = topo[topo.geometry.within(taliabu_union.buffer(0.015))].copy()

    jalan = pyogrio.read_dataframe(GDB_PATH, layer="JALAN_LN_50K")
    jalan = jalan[jalan.geometry.intersects(taliabu_union.buffer(0.005))].copy()

    sungai = pyogrio.read_dataframe(GDB_PATH, layer="SUNGAI_LN_50K")
    sungai = sungai[sungai.geometry.intersects(taliabu_union.buffer(0.005))].copy()

    permukiman = pyogrio.read_dataframe(GDB_PATH, layer="PERMUKIMAN_AR_50K")
    permukiman = permukiman[permukiman.geometry.intersects(taliabu_union.buffer(0.005))].copy()

    danau = pyogrio.read_dataframe(GDB_PATH, layer="DANAU_AR_50K")
    danau = danau[danau.geometry.intersects(taliabu_union.buffer(0.005))].copy()

    dermaga = pyogrio.read_dataframe(GDB_PATH, layer="DERMAGA_LN_50K")
    jembatan = pyogrio.read_dataframe(GDB_PATH, layer="JEMBATAN_LN_50K")

    penutup = pyogrio.read_dataframe(GDB_PATH, layer="PENUTUPLAHAN_AR_50K")
    penutup = penutup[penutup.geometry.intersects(taliabu_union.buffer(0.002))].copy()

    # --- 3. Compute Elevation Grid & Terrarium DEM Tiles ---
    print("3/7 Building elevation grid from 5,053 contours + 1,686 spotheights...")
    # Bounding box covering all of Pulau Taliabu + surrounding sea
    BBOX_W, BBOX_S, BBOX_E, BBOX_N = 124.25, -2.10, 125.40, -1.55
    GW, GH = 1400, 680  # ~90m resolution grid

    sample_pts = []
    sample_vals = []

    # Sample contour lines every ~0.0012 deg (~130m)
    for _, row in kontur.iterrows():
        val = float(row["VALKNT"])
        geom = row.geometry
        if geom is None or geom.is_empty:
            continue
        lines = list(geom.geoms) if hasattr(geom, "geoms") else [geom]
        for ln in lines:
            coords = list(ln.coords)
            if not coords:
                continue
            step = max(1, len(coords) // max(2, int(ln.length / 0.0015)))
            for c in coords[::step]:
                sample_pts.append((c[0], c[1]))
                sample_vals.append(val)
            if len(coords) > 1:
                sample_pts.append((coords[-1][0], coords[-1][1]))
                sample_vals.append(val)

    # Add all spot heights
    for _, row in spot.iterrows():
        sample_pts.append((row.geometry.x, row.geometry.y))
        sample_vals.append(float(row["ELEVAS"]))

    # Add coastline 0m anchor points along land boundary
    land_geom = ensure_valid(taliabu_union)
    land_polys = list(land_geom.geoms) if hasattr(land_geom, "geoms") else [land_geom]
    for poly in land_polys:
        ext_coords = list(poly.exterior.coords)
        step = max(1, len(ext_coords) // max(4, int(poly.exterior.length / 0.002)))
        for c in ext_coords[::step]:
            sample_pts.append((c[0], c[1]))
            sample_vals.append(0.0)

    pts_arr = np.array(sample_pts, dtype=np.float64)
    vals_arr = np.array(sample_vals, dtype=np.float64)

    # Rasterize land mask using PIL ImageDraw for blazing speed
    mask_img = Image.new("L", (GW, GH), 0)
    draw = ImageDraw.Draw(mask_img)

    def lonlat_to_px(lon, lat):
        px = (lon - BBOX_W) / (BBOX_E - BBOX_W) * (GW - 1)
        py = (BBOX_N - lat) / (BBOX_N - BBOX_S) * (GH - 1)
        return (px, py)

    for poly in land_polys:
        pts_px = [lonlat_to_px(c[0], c[1]) for c in poly.exterior.coords]
        if len(pts_px) >= 3:
            draw.polygon(pts_px, fill=255)
        for hole in poly.interiors:
            h_px = [lonlat_to_px(c[0], c[1]) for c in hole.coords]
            if len(h_px) >= 3:
                draw.polygon(h_px, fill=0)

    land_mask = np.array(mask_img) > 127

    xs = np.linspace(BBOX_W, BBOX_E, GW)
    ys = np.linspace(BBOX_N, BBOX_S, GH)  # top to bottom
    grid_x, grid_y = np.meshgrid(xs, ys)

    land_yx = np.argwhere(land_mask)
    query_pts = np.column_stack([grid_x[land_mask], grid_y[land_mask]])

    tree = cKDTree(pts_arr)
    dists, idxs = tree.query(query_pts, k=6, workers=-1)
    weights = 1.0 / (np.maximum(dists, 1e-6) ** 2)
    interp_vals = np.sum(weights * vals_arr[idxs], axis=1) / np.sum(weights, axis=1)

    elev_grid = np.zeros((GH, GW), dtype=np.float32)
    elev_grid[land_mask] = interp_vals.astype(np.float32)
    # Smooth inside land while keeping sea at 0
    elev_smooth = gaussian_filter(elev_grid, sigma=1.1)
    elev_grid = np.where(land_mask, np.maximum(elev_smooth, 1.0), 0.0)

    def sample_elev(lon: float, lat: float) -> float:
        gx = int(round((lon - BBOX_W) / (BBOX_E - BBOX_W) * (GW - 1)))
        gy = int(round((BBOX_N - lat) / (BBOX_N - BBOX_S) * (GH - 1)))
        gx = max(0, min(GW - 1, gx))
        gy = max(0, min(GH - 1, gy))
        return round(float(elev_grid[gy, gx]), 1)

    # Generate Terrarium RGB PNG tiles for z = 8..11
    print("4/7 Generating Terrarium 3D DEM PNG tiles (z=8..11)...")
    tile_count = 0
    for z in [8, 9, 10, 11]:
        x0, y0 = lonlat_to_tile(BBOX_W, BBOX_N, z)
        x1, y1 = lonlat_to_tile(BBOX_E, BBOX_S, z)
        for tx in range(x0, x1 + 1):
            for ty in range(y0, y1 + 1):
                tw, ts, te, tn = tile_to_lonlat_bounds(tx, ty, z)
                tile_lons = np.linspace(tw, te, 256, endpoint=False) + (te - tw) / 512.0
                tile_lats = np.linspace(tn, ts, 256, endpoint=False) - (tn - ts) / 512.0
                tlon_g, tlat_g = np.meshgrid(tile_lons, tile_lats)

                px_f = (tlon_g - BBOX_W) / (BBOX_E - BBOX_W) * (GW - 1)
                py_f = (BBOX_N - tlat_g) / (BBOX_N - BBOX_S) * (GH - 1)
                px_i = np.clip(np.round(px_f).astype(int), 0, GW - 1)
                py_i = np.clip(np.round(py_f).astype(int), 0, GH - 1)
                in_bounds = (tlon_g >= BBOX_W) & (tlon_g <= BBOX_E) & (tlat_g >= BBOX_S) & (tlat_g <= BBOX_N)
                telev = np.where(in_bounds, elev_grid[py_i, px_i], 0.0)

                # Mapzen Terrarium RGB encoding: elev = (R * 256 + G + B / 256) - 32768
                val = telev + 32768.0
                r = np.floor(val / 256.0).astype(np.uint8)
                g = (np.floor(val) % 256).astype(np.uint8)
                b = np.floor((val - np.floor(val)) * 256.0).astype(np.uint8)
                rgb = np.stack([r, g, b], axis=-1)

                tdir = OUT_DEM / str(z) / str(tx)
                tdir.mkdir(parents=True, exist_ok=True)
                Image.fromarray(rgb, mode="RGB").save(tdir / f"{ty}.png", optimize=True)
                tile_count += 1
    print(f"    Generated {tile_count} Terrarium DEM tiles.")

    # --- 5. Hypsometric Elevation Zones (Dataran Rendah -> Pegunungan) ---
    print("5/7 Vectorizing hypsometric elevation zones...")
    bands = [
        ("dataran-rendah", "Dataran Rendah & Pesisir (0–100 m)", 0, 100, "#22C55E", 20),
        ("perbukitan-rendah", "Perbukitan Rendah (100–300 m)", 100, 300, "#84CC16", 80),
        ("perbukitan-tinggi", "Perbukitan Menengah (300–600 m)", 300, 600, "#EAB308", 180),
        ("dataran-tinggi", "Dataran Tinggi (600–1.000 m)", 600, 1000, "#F97316", 320),
        ("pegunungan", "Pegunungan Puncak (>1.000 m)", 1000, 2000, "#B45309", 480),
    ]
    # Coarse grid for clean fast-rendering polygons (~450m cell)
    CW, CH = 240, 116
    dx = (BBOX_E - BBOX_W) / CW
    dy = (BBOX_N - BBOX_S) / CH
    c_xs = np.linspace(BBOX_W + dx / 2, BBOX_E - dx / 2, CW)
    c_ys = np.linspace(BBOX_N - dy / 2, BBOX_S + dy / 2, CH)
    px_c = np.clip(np.round((c_xs - BBOX_W) / (BBOX_E - BBOX_W) * (GW - 1)).astype(int), 0, GW - 1)
    py_c = np.clip(np.round((BBOX_N - c_ys) / (BBOX_N - BBOX_S) * (GH - 1)).astype(int), 0, GH - 1)
    coarse_elev = elev_grid[np.ix_(py_c, px_c)]
    coarse_mask = land_mask[np.ix_(py_c, px_c)]

    elev_zone_features = []
    elev_stats = []
    total_land_km2 = float(gpd.GeoSeries([land_geom], crs="EPSG:4326").to_crs(epsg=UTM_EPSG).area.iloc[0] / 1e6)

    for band_id, label, emin, emax, color, extrude_h in bands:
        cells = []
        if emin == 0:
            sel = coarse_mask & (coarse_elev < emax)
        else:
            sel = coarse_mask & (coarse_elev >= emin) & (coarse_elev < emax)
        ys_idx, xs_idx = np.where(sel)
        for r_i, c_i in zip(ys_idx, xs_idx):
            lon0 = BBOX_W + c_i * dx
            lat1 = BBOX_N - r_i * dy
            cells.append(box(lon0, lat1 - dy, lon0 + dx, lat1))
        if not cells:
            continue
        merged = ensure_valid(unary_union(cells).intersection(land_geom))
        if merged.is_empty:
            continue
        # Remove tiny specks < 0.00001 deg2 and simplify
        if hasattr(merged, "geoms"):
            kept = [g for g in merged.geoms if g.area > 0.000015 and isinstance(g, (Polygon, MultiPolygon))]
            if not kept:
                continue
            merged = unary_union(kept)
        merged = merged.simplify(0.0012, preserve_topology=True)
        area_km2 = float(gpd.GeoSeries([merged], crs="EPSG:4326").to_crs(epsg=UTM_EPSG).area.iloc[0] / 1e6)
        area_ha = area_km2 * 100.0
        pct = (area_km2 / total_land_km2) * 100.0

        geojson_geom = mapping(merged)
        geojson_geom["coordinates"] = round_coords(geojson_geom["coordinates"], 4)
        elev_zone_features.append({
            "type": "Feature",
            "properties": {
                "id": band_id,
                "level": "elevasi",
                "nama": label,
                "elev_min": emin,
                "elev_max": emax,
                "color": color,
                "extrude_height": extrude_h,
                "luas_km2": round(area_km2, 2),
                "luas_ha": round(area_ha, 1),
                "persen": round(pct, 1),
            },
            "geometry": geojson_geom,
        })
        elev_stats.append({
            "id": band_id,
            "label": label,
            "minM": emin,
            "maxM": emax,
            "color": color,
            "areaKm2": round(area_km2, 2),
            "areaHa": round(area_ha, 1),
            "percent": round(pct, 1),
        })

    (OUT_DATA / "elevation_zones.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": elev_zone_features}, separators=(",", ":"))
    )

    # --- 6. Administrative Layers (Kabupaten, Kecamatan, Desa/Kota Voronoi Zones) ---
    print("6/7 Exporting Administrative & POI GeoJSONs...")
    kec_utm = kec_gdf.to_crs(epsg=UTM_EPSG)
    jalan_utm = jalan.to_crs(epsg=UTM_EPSG)
    sungai_utm = sungai.to_crs(epsg=UTM_EPSG)

    kec_records = []
    kec_features = []
    total_rbi_km2 = 0.0
    total_bps_km2 = 0.0
    total_penduduk = 0

    for idx, row in kec_gdf.iterrows():
        nama = str(row["NAMOBJ"])
        meta = BPS_KECAMATAN[nama]
        geom_raw = ensure_valid(row.geometry)
        geom_utm = kec_utm.loc[idx].geometry
        area_km2 = float(geom_utm.area / 1e6)
        area_ha = area_km2 * 100.0
        total_rbi_km2 += area_km2
        total_bps_km2 += meta["luas_bps_km2"]
        total_penduduk += meta["penduduk"]

        # Spatial stats inside kecamatan
        sp_in = spot[spot.geometry.within(geom_raw)]
        el_min = round(float(sp_in["ELEVAS"].min()), 1) if len(sp_in) else 0.0
        el_max = round(float(sp_in["ELEVAS"].max()), 1) if len(sp_in) else 0.0
        el_avg = round(float(sp_in["ELEVAS"].mean()), 1) if len(sp_in) else 0.0

        j_clip = jalan_utm[jalan_utm.geometry.intersects(geom_utm)].geometry.intersection(geom_utm)
        jalan_km = round(float(j_clip.length.sum() / 1000.0), 2)

        s_clip = sungai_utm[sungai_utm.geometry.intersects(geom_utm)].geometry.intersection(geom_utm)
        sungai_km = round(float(s_clip.length.sum() / 1000.0), 2)

        rep = geom_raw.representative_point()
        bounds = [round(float(b), 5) for b in geom_raw.bounds]
        kec_id = slugify(nama)

        rec = {
            "id": kec_id,
            "level": "kecamatan",
            "nama": nama,
            "ibukota": meta["ibukota"],
            "luas_rbi_km2": round(area_km2, 2),
            "luas_rbi_ha": round(area_ha, 1),
            "luas_bps_km2": meta["luas_bps_km2"],
            "penduduk": meta["penduduk"],
            "kepadatan": round(meta["penduduk"] / area_km2, 1),
            "jumlah_desa": meta["jumlah_desa"],
            "daftar_desa": meta["daftar_desa"],
            "puskesmas": meta["puskesmas"],
            "elevasi_min": el_min,
            "elevasi_max": el_max,
            "elevasi_rata": el_avg,
            "jalan_km": jalan_km,
            "sungai_km": sungai_km,
            "color": meta["color"],
            "center": [round(rep.x, 5), round(rep.y, 5)],
            "bbox": bounds,
        }
        kec_records.append(rec)

        simp = geom_raw.simplify(0.0003, preserve_topology=True)
        g_map = mapping(simp)
        g_map["coordinates"] = round_coords(g_map["coordinates"], 5)
        kec_features.append({
            "type": "Feature",
            "id": kec_id,
            "properties": {**rec, "daftar_desa": ", ".join(meta["daftar_desa"])},
            "geometry": g_map,
        })

    for rec, feat in zip(kec_records, kec_features):
        pct = round(rec["luas_rbi_km2"] / total_rbi_km2 * 100.0, 1)
        rec["persen_luas"] = pct
        feat["properties"]["persen_luas"] = pct

    (OUT_DATA / "admin_kecamatan.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": kec_features}, separators=(",", ":"))
    )

    # Kabupaten GeoJSON
    kab_simp = ensure_valid(taliabu_union).simplify(0.00045, preserve_topology=True)
    kab_gmap = mapping(kab_simp)
    kab_gmap["coordinates"] = round_coords(kab_gmap["coordinates"], 5)
    kab_props = {
        "id": "pulau-taliabu",
        "level": "kabupaten",
        "nama": "Kabupaten Pulau Taliabu",
        "provinsi": "Maluku Utara",
        "ibukota": "Bobong",
        "luas_rbi_km2": round(total_rbi_km2, 2),
        "luas_rbi_ha": round(total_rbi_km2 * 100.0, 1),
        "luas_bps_km2": round(total_bps_km2, 2),
        "penduduk": total_penduduk,
        "kepadatan": round(total_penduduk / total_rbi_km2, 1),
        "jumlah_kecamatan": 8,
        "jumlah_desa": sum(m["jumlah_desa"] for m in BPS_KECAMATAN.values()),
        "center": [124.78, -1.82],
        "bbox": [round(float(b), 5) for b in kab_simp.bounds],
    }
    (OUT_DATA / "admin_kabupaten.geojson").write_text(
        json.dumps({
            "type": "FeatureCollection",
            "features": [{"type": "Feature", "id": "pulau-taliabu", "properties": kab_props, "geometry": kab_gmap}]
        }, separators=(",", ":"))
    )

    # --- Build Desa/Kota Voronoi Zones clipped per Kecamatan ---
    settlement_pts = topo[topo["FTYPE"].isin(["Ibukota Kecamatan", "Ibukota Desa", "Kampung / Dusun"])].copy()
    # Add missing capitals Samuya (Taliabu Timur) & Tabona (Tabona) from exact RBI PERMUKIMAN_AR_50K centroids
    extra_settlements = [
        {"NAMOBJ": "Samuya", "FTYPE": "Ibukota Kecamatan", "lon": 125.19808, "lat": -1.73430, "kec": "Taliabu Timur"},
        {"NAMOBJ": "Tabona", "FTYPE": "Ibukota Kecamatan", "lon": 124.89294, "lat": -1.92476, "kec": "Tabona"},
        {"NAMOBJ": "Tubang", "FTYPE": "Ibukota Desa", "lon": 125.10819, "lat": -1.70020, "kec": "Taliabu Timur"},
        {"NAMOBJ": "Parigi", "FTYPE": "Ibukota Desa", "lon": 125.29362, "lat": -1.78194, "kec": "Taliabu Timur"},
        {"NAMOBJ": "Penu", "FTYPE": "Ibukota Desa", "lon": 125.09545, "lat": -1.76202, "kec": "Taliabu Timur"},
        {"NAMOBJ": "Kabunu", "FTYPE": "Ibukota Desa", "lon": 124.86194, "lat": -1.87214, "kec": "Tabona"},
        {"NAMOBJ": "Kataga", "FTYPE": "Ibukota Desa", "lon": 124.87300, "lat": -1.87083, "kec": "Tabona"},
    ]

    desa_seeds: list[dict] = []
    seen_names: set[str] = set()
    for _, r in settlement_pts.iterrows():
        nm = str(r["NAMOBJ"]).strip()
        if not nm or nm == "Dofa":
            continue
        pt = Point(r.geometry.x, r.geometry.y)
        parent_kec = None
        for _, krow in kec_gdf.iterrows():
            if ensure_valid(krow.geometry).contains(pt) or ensure_valid(krow.geometry).distance(pt) < 0.005:
                parent_kec = str(krow["NAMOBJ"])
                break
        if not parent_kec:
            continue
        key = f"{parent_kec}:{nm.lower()}"
        if key in seen_names:
            continue
        seen_names.add(key)
        desa_seeds.append({
            "nama": nm,
            "tipe": "Ibu Kota Kabupaten" if nm == "Bobong" else str(r["FTYPE"]),
            "lon": round(float(r.geometry.x), 5),
            "lat": round(float(r.geometry.y), 5),
            "kecamatan": parent_kec,
            "sumber": "RBI-50K TOPONIMI_PT_50K",
        })

    for ex in extra_settlements:
        key = f"{ex['kec']}:{ex['NAMOBJ'].lower()}"
        if key not in seen_names:
            seen_names.add(key)
            desa_seeds.append({
                "nama": ex["NAMOBJ"],
                "tipe": ex["FTYPE"],
                "lon": ex["lon"],
                "lat": ex["lat"],
                "kecamatan": ex["kec"],
                "sumber": "RBI-50K PERMUKIMAN_AR_50K",
            })

    desa_features = []
    for _, krow in kec_gdf.iterrows():
        kname = str(krow["NAMOBJ"])
        kpoly = ensure_valid(krow.geometry)
        kmeta = BPS_KECAMATAN[kname]
        seeds = [s for s in desa_seeds if s["kecamatan"] == kname]
        if not seeds:
            continue

        if len(seeds) == 1:
            zone_polys = [kpoly]
        else:
            # Voronoi in degrees (with mirror/far radius) clipped to kecamatan polygon
            coords_np = np.array([[s["lon"], s["lat"]] for s in seeds])
            # Add 4 distant bounding box points so Voronoi is always well-formed even for 2 points
            dummy = np.array([
                [123.0, -3.5], [127.0, -3.5], [127.0, 0.0], [123.0, 0.0]
            ])
            vor = Voronoi(np.vstack([coords_np, dummy]))
            regions, vertices = voronoi_finite_polygons_2d(vor, radius=5.0)
            zone_polys = []
            for p_idx in range(len(seeds)):
                poly_pts = vertices[regions[p_idx]]
                vpoly = ensure_valid(Polygon(poly_pts))
                clipped = ensure_valid(vpoly.intersection(kpoly))
                zone_polys.append(clipped)

        # Compute area weights + capital bonus for proportional population split
        raw_areas = []
        for zp in zone_polys:
            if zp.is_empty:
                raw_areas.append(0.1)
            else:
                a = float(gpd.GeoSeries([zp], crs="EPSG:4326").to_crs(epsg=UTM_EPSG).area.iloc[0] / 1e6)
                raw_areas.append(max(a, 0.05))
        weights_pop = []
        for s, a in zip(seeds, raw_areas):
            mult = 1.8 if "Ibukota" in s["tipe"] or "Ibu Kota" in s["tipe"] else 1.0
            weights_pop.append((a ** 0.45) * mult)
        w_sum = sum(weights_pop)

        allocated = 0
        for i, (s, zp, a_km2, w) in enumerate(zip(seeds, zone_polys, raw_areas, weights_pop)):
            if zp.is_empty:
                continue
            if i == len(seeds) - 1:
                pop_est = max(50, kmeta["penduduk"] - allocated)
            else:
                pop_est = max(50, int(round(kmeta["penduduk"] * (w / w_sum))))
                allocated += pop_est

            simp = zp.simplify(0.0003, preserve_topology=True)
            g_map = mapping(simp)
            g_map["coordinates"] = round_coords(g_map["coordinates"], 5)
            d_id = slugify(f"{kname}-{s['nama']}")
            elev_m = sample_elev(s["lon"], s["lat"])
            desa_features.append({
                "type": "Feature",
                "id": d_id,
                "properties": {
                    "id": d_id,
                    "level": "desa",
                    "nama": s["nama"],
                    "tipe": s["tipe"],
                    "kecamatan": kname,
                    "kecamatan_id": slugify(kname),
                    "luas_km2": round(a_km2, 2),
                    "luas_ha": round(a_km2 * 100.0, 1),
                    "penduduk": pop_est,
                    "kepadatan": round(pop_est / max(a_km2, 0.05), 1),
                    "elevasi_m": elev_m,
                    "center": [s["lon"], s["lat"]],
                    "bbox": [round(float(b), 5) for b in simp.bounds],
                    "color": kmeta["color"],
                    "sumber": f"{s['sumber']} (Zonasi & Est. Proporsional BPS)",
                },
                "geometry": g_map,
            })

    (OUT_DATA / "admin_desa.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": desa_features}, separators=(",", ":"))
    )

    # --- Build POIs (Google Maps style: Pemerintahan, Kesehatan, Topografi Tinggi/Rendah, Kota/Desa) ---
    poi_features = []

    def add_poi(pid, nama, kategori, subkategori, lon, lat, deskripsi, kecamatan="", extra=None):
        elev_m = sample_elev(lon, lat)
        props = {
            "id": pid,
            "nama": nama,
            "kategori": kategori,
            "subkategori": subkategori,
            "kecamatan": kecamatan,
            "elevasi_m": elev_m,
            "zona_ketinggian": (
                "Dataran Tinggi (>500 m)" if elev_m >= 500
                else ("Perbukitan (100–500 m)" if elev_m >= 100 else "Dataran Rendah (<100 m)")
            ),
            "deskripsi": deskripsi,
            "lon": round(lon, 5),
            "lat": round(lat, 5),
        }
        if extra:
            props.update(extra)
        poi_features.append({
            "type": "Feature",
            "id": pid,
            "properties": props,
            "geometry": {"type": "Point", "coordinates": [round(lon, 5), round(lat, 5)]},
        })

    # Helper to find kecamatan of a point
    def find_kec(lon, lat):
        pt = Point(lon, lat)
        for _, krow in kec_gdf.iterrows():
            if ensure_valid(krow.geometry).contains(pt):
                return str(krow["NAMOBJ"])
        # nearest
        dists = [(ensure_valid(krow.geometry).distance(pt), str(krow["NAMOBJ"])) for _, krow in kec_gdf.iterrows()]
        return min(dists)[1]

    # 1) Pemerintahan
    kb_row = topo[topo["FTYPE"] == "Kantor Bupati"]
    if len(kb_row):
        r = kb_row.iloc[0]
        add_poi(
            "gov-kantor-bupati",
            "Kantor Bupati Pulau Taliabu",
            "pemerintahan",
            "Pusat Pemerintahan Kabupaten",
            r.geometry.x,
            r.geometry.y,
            "Pusat pemerintahan Kabupaten Pulau Taliabu di Ibu Kota Bobong.",
            "Taliabu Barat",
            {"luas_km2": round(total_rbi_km2, 2), "penduduk": total_penduduk},
        )

    # Kantor Kecamatan (from seeds of Ibukota Kecamatan)
    for d in desa_features:
        p = d["properties"]
        if "Ibukota Kecamatan" in p["tipe"] or "Ibu Kota Kabupaten" in p["tipe"]:
            kname = p["kecamatan"]
            krec = next(r for r in kec_records if r["nama"] == kname)
            add_poi(
                f"gov-camat-{slugify(kname)}",
                f"Kantor Kecamatan {kname}",
                "pemerintahan",
                f"Ibu Kota: {p['nama']}",
                p["center"][0] + 0.0012,
                p["center"][1] + 0.0008,
                f"Pusat administrasi Kecamatan {kname} di {p['nama']}.",
                kname,
                {"luas_km2": krec["luas_rbi_km2"], "penduduk": krec["penduduk"]},
            )

    # Pelabuhan & Dermaga
    pel = topo[topo["FTYPE"] == "Pelabuhan Samudera"]
    for i, (_, r) in enumerate(pel.iterrows()):
        add_poi(
            f"gov-pelabuhan-{i}",
            str(r["NAMOBJ"]),
            "pemerintahan",
            "Pelabuhan Samudera",
            r.geometry.x,
            r.geometry.y,
            "Pelabuhan utama penghubung laut Pulau Taliabu.",
            find_kec(r.geometry.x, r.geometry.y),
        )
    for i, (_, r) in enumerate(dermaga.iterrows()):
        c = r.geometry.centroid
        if c.x <= 125.33:
            add_poi(
                f"gov-dermaga-{i}",
                f"Dermaga Laut {find_kec(c.x, c.y)}",
                "pemerintahan",
                "Dermaga Laut (RBI-50K)",
                c.x,
                c.y,
                "Fasilitas tambat perahu dan pelayaran lokal.",
                find_kec(c.x, c.y),
            )

    # 2) Kesehatan (RSUD Bobong + 8 Puskesmas)
    add_poi(
        "kes-rsud-bobong",
        "RSUD Bobong (Kelas C)",
        "kesehatan",
        "Rumah Sakit Umum Daerah",
        124.3895,
        -1.9462,
        "Rumah sakit rujukan utama Kabupaten Pulau Taliabu, Jl. Lintas Selatan, Desa Ratahaya/Bobong.",
        "Taliabu Barat",
    )
    for d in desa_features:
        p = d["properties"]
        if "Ibukota Kecamatan" in p["tipe"] or "Ibu Kota Kabupaten" in p["tipe"]:
            kname = p["kecamatan"]
            kmeta = BPS_KECAMATAN[kname]
            add_poi(
                f"kes-pkm-{slugify(kname)}",
                kmeta["puskesmas"],
                "kesehatan",
                "Puskesmas",
                p["center"][0] - 0.0014,
                p["center"][1] - 0.0009,
                f"Fasilitas kesehatan tingkat pertama melayani Kecamatan {kname}.",
                kname,
            )

    # 3) Topografi: Gunung, Bukit, Puncak Spotheight & Dataran Rendah / Danau / Tanjung
    peaks = topo[topo["FTYPE"].isin(["Gunung", "Bukit"])].copy()
    for i, (_, r) in enumerate(peaks.iterrows()):
        nm = str(r["NAMOBJ"]).strip()
        el = sample_elev(r.geometry.x, r.geometry.y)
        sub = "Dataran Tinggi / Gunung" if el >= 500 or r["FTYPE"] == "Gunung" else "Bukit / Perbukitan"
        add_poi(
            f"topo-peak-{i}",
            nm,
            "topografi",
            sub,
            r.geometry.x,
            r.geometry.y,
            f"Kenampakan relief {r['FTYPE']} dengan elevasi ±{el:.0f} m dpl.",
            find_kec(r.geometry.x, r.geometry.y),
        )

    # Highest spotheight summit if distinct
    top_spot = spot.sort_values("ELEVAS", ascending=False).iloc[0]
    add_poi(
        "topo-puncak-tertinggi",
        f"Puncak Tertinggi Taliabu ({top_spot['ELEVAS']:.0f} m)",
        "topografi",
        "Titik Tinggi Tertinggi (RBI-50K)",
        top_spot.geometry.x,
        top_spot.geometry.y,
        f"Titik elevasi tertinggi pada dataset SPOTHEIGHT_PT_50K ({top_spot['ELEVAS']:.1f} m dpl).",
        find_kec(top_spot.geometry.x, top_spot.geometry.y),
        {"elevasi_m": round(float(top_spot["ELEVAS"]), 1)},
    )

    # Lowland landmarks (Danau & major Tanjung)
    lakes = topo[topo["FTYPE"] == "Danau/Situ"]
    for i, (_, r) in enumerate(lakes.iterrows()):
        add_poi(
            f"topo-danau-{i}",
            f"Danau {r['NAMOBJ']}",
            "topografi",
            "Dataran Rendah / Danau",
            r.geometry.x,
            r.geometry.y,
            "Perairan daratan & cekungan dataran rendah di Pulau Taliabu.",
            find_kec(r.geometry.x, r.geometry.y),
        )

    # Major capes / lowland coastal points (sample ~10 evenly spaced Tanjung)
    capes = topo[topo["FTYPE"] == "Tanjung"].iloc[::6]
    for i, (_, r) in enumerate(capes.iterrows()):
        add_poi(
            f"topo-tanjung-{i}",
            str(r["NAMOBJ"]),
            "topografi",
            "Dataran Rendah / Pesisir",
            r.geometry.x,
            r.geometry.y,
            "Kawasan pesisir dataran rendah (<50 m dpl).",
            find_kec(r.geometry.x, r.geometry.y),
        )

    # 4) Kota / Desa markers
    for d in desa_features:
        p = d["properties"]
        add_poi(
            f"place-{p['id']}",
            p["nama"],
            "kota_desa",
            p["tipe"],
            p["center"][0],
            p["center"][1],
            f"{p['tipe']} di Kecamatan {p['kecamatan']}.",
            p["kecamatan"],
            {
                "desa_id": p["id"],
                "kecamatan_id": p["kecamatan_id"],
                "luas_km2": p["luas_km2"],
                "luas_ha": p["luas_ha"],
                "penduduk": p["penduduk"],
            },
        )

    (OUT_DATA / "poi_taliabu.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": poi_features}, separators=(",", ":"))
    )

    # --- 7. Export Optimized Vector Layers (Kontur, Jalan, Sungai, Permukiman, Danau) ---
    print("7/7 Exporting optimized vector overlays & compiling taliabuStats.ts...")
    # Kontur: every 50m interval, simplified
    kontur_50 = kontur[(kontur["VALKNT"] % 50 == 0) & (kontur.geometry.intersects(taliabu_union.buffer(0.002)))].copy()
    kontur_50["is_index"] = (kontur_50["VALKNT"] % 100 == 0).astype(int)
    kontur_50["val"] = kontur_50["VALKNT"].astype(int)
    kontur_50["geometry"] = kontur_50.geometry.simplify(0.0003, preserve_topology=True)
    (OUT_DATA / "kontur.geojson").write_text(
        json.dumps(to_2d_geojson_features(kontur_50, ["val", "is_index"], 4), separators=(",", ":"))
    )

    # Jalan
    jalan_exp = jalan.copy()
    jalan_exp["kelas"] = jalan_exp["REMARK"].replace({" ": "Jalan Lain"}).fillna("Jalan Lain")
    jalan_exp["geometry"] = jalan_exp.geometry.simplify(0.0002, preserve_topology=True)
    (OUT_DATA / "jalan.geojson").write_text(
        json.dumps(to_2d_geojson_features(jalan_exp, ["kelas"], 5), separators=(",", ":"))
    )

    # Sungai
    sungai_exp = sungai.copy()
    sungai_exp["nama"] = sungai_exp["NAMOBJ"].fillna("").astype(str).str.strip()
    sungai_exp["kelas"] = sungai_exp["REMARK"].fillna("Sungai")
    sungai_exp["geometry"] = sungai_exp.geometry.simplify(0.00025, preserve_topology=True)
    (OUT_DATA / "sungai.geojson").write_text(
        json.dumps(to_2d_geojson_features(sungai_exp, ["nama", "kelas"], 5), separators=(",", ":"))
    )

    # Permukiman
    perm_exp = permukiman.copy()
    perm_exp["geometry"] = perm_exp.geometry.simplify(0.00012, preserve_topology=True)
    (OUT_DATA / "permukiman.geojson").write_text(
        json.dumps(to_2d_geojson_features(perm_exp, ["REMARK"], 5), separators=(",", ":"))
    )

    # Danau
    danau_exp = danau.copy()
    danau_exp["geometry"] = danau_exp.geometry.simplify(0.00015, preserve_topology=True)
    (OUT_DATA / "danau.geojson").write_text(
        json.dumps(to_2d_geojson_features(danau_exp, ["REMARK"], 5), separators=(",", ":"))
    )

    # --- Compute Penutup Lahan & Unit Statistics for taliabuStats.ts ---
    penutup_utm = penutup.to_crs(epsg=UTM_EPSG).copy()
    penutup_utm["area_km2"] = penutup_utm.geometry.area / 1e6
    penutup_grp = penutup_utm.groupby("REMARK")["area_km2"].agg(["sum", "count"]).reset_index()
    penutup_total = float(penutup_grp["sum"].sum())

    landcover_colors = {
        "Hutan Rimba": "#15803D",
        "Semak Belukar": "#65A30D",
        "Perkebunan/Kebun": "#0D9488",
        "Tegalan/Ladang": "#CA8A04",
        "Tanah Kosong/Gundul": "#D97706",
        "Permukiman dan Tempat Kegiatan": "#E11D48",
        "Hutan Bakau/Mangrove": "#047857",
        "Rawa": "#0284C7",
        "Padang Rumput": "#84CC16",
        "Sungai": "#2563EB",
        "Danau/Situ": "#38BDF8",
        "Pasir/Bukit Pasir Laut": "#FDE047",
        "Waduk": "#0EA5E9",
        "Jalan": "#64748B",
    }
    landcover_stats = []
    for _, r in penutup_grp.sort_values("sum", ascending=False).iterrows():
        nm = str(r["REMARK"])
        km2 = round(float(r["sum"]), 2)
        landcover_stats.append({
            "label": nm,
            "areaKm2": km2,
            "areaHa": round(km2 * 100.0, 1),
            "percent": round(km2 / penutup_total * 100.0, 2),
            "polygonCount": int(r["count"]),
            "color": landcover_colors.get(nm, "#64748B"),
        })

    # Road lengths by class
    jalan_utm["len_km"] = jalan_utm.geometry.length / 1000.0
    jalan_utm["kelas"] = jalan_utm["REMARK"].replace({" ": "Jalan Lain"}).fillna("Jalan Lain")
    road_stats = [
        {"kelas": str(k), "panjangKm": round(float(v), 2)}
        for k, v in jalan_utm.groupby("kelas")["len_km"].sum().sort_values(ascending=False).items()
    ]

    total_jalan_km = round(float(jalan_utm["len_km"].sum()), 2)
    total_sungai_km = round(float(sungai_utm.geometry.length.sum() / 1000.0), 2)
    perm_utm = permukiman.to_crs(epsg=UTM_EPSG)
    total_perm_ha = round(float(perm_utm.geometry.area.sum() / 1e4), 2)
    danau_utm = danau.to_crs(epsg=UTM_EPSG)
    total_danau_ha = round(float(danau_utm.geometry.area.sum() / 1e4), 2)

    pulau_count = int((topo["FTYPE"] == "Pulau").sum())
    gunung_count = int((topo["FTYPE"] == "Gunung").sum())
    bukit_count = int((topo["FTYPE"] == "Bukit").sum())

    stats_payload = {
        "kabupaten": {
            "nama": "Kabupaten Pulau Taliabu",
            "provinsi": "Maluku Utara",
            "ibukota": "Bobong",
            "luasRbiKm2": round(total_rbi_km2, 2),
            "luasRbiHa": round(total_rbi_km2 * 100.0, 1),
            "luasRbiM2": int(round(total_rbi_km2 * 1_000_000)),
            "luasBpsKm2": round(total_bps_km2, 2),
            "penduduk": total_penduduk,
            "kepadatan": round(total_penduduk / total_rbi_km2, 1),
            "jumlahKecamatan": 8,
            "jumlahDesa": sum(m["jumlah_desa"] for m in BPS_KECAMATAN.values()),
            "elevasiMinM": round(float(spot["ELEVAS"].min()), 1),
            "elevasiMaxM": round(float(spot["ELEVAS"].max()), 1),
            "elevasiRataM": round(float(spot["ELEVAS"].mean()), 1),
        },
        "kecamatan": sorted(kec_records, key=lambda x: -x["luas_rbi_km2"]),
        "penutupLahan": landcover_stats,
        "zonaElevasi": elev_stats,
        "infrastruktur": {
            "totalJalanKm": total_jalan_km,
            "jalanPerKelas": road_stats,
            "totalSungaiKm": total_sungai_km,
            "jumlahRuasSungai": int(len(sungai)),
            "totalPermukimanHa": total_perm_ha,
            "jumlahKlasterPermukiman": int(len(permukiman)),
            "totalDanauHa": total_danau_ha,
            "jumlahDanau": int(len(danau)),
            "jumlahPulau": pulau_count,
            "jumlahGunung": gunung_count,
            "jumlahBukit": bukit_count,
            "jumlahPuskesmas": 8,
            "jumlahRumahSakit": 1,
            "jumlahDermaga": int(len(dermaga)),
            "jumlahJembatan": int(len(jembatan)),
        },
        "sumber": [
            "RBI Skala 1:50.000 KUGI 5.0 (RBI50K_PULAU TALIABU_KUGI50.gdb)",
            "BPS Kabupaten Pulau Taliabu Dalam Angka",
            "Kementerian Kesehatan RI (RSUD Bobong & 8 Puskesmas)",
        ],
    }

    ts_code = (
        "// Auto-generated from RBI50K_PULAU TALIABU_KUGI50.gdb by scripts/extract_rbi50k.py\n"
        "export interface KecamatanStat {\n"
        "  id: string;\n"
        "  level: string;\n"
        "  nama: string;\n"
        "  ibukota: string;\n"
        "  luas_rbi_km2: number;\n"
        "  luas_rbi_ha: number;\n"
        "  luas_bps_km2: number;\n"
        "  persen_luas: number;\n"
        "  penduduk: number;\n"
        "  kepadatan: number;\n"
        "  jumlah_desa: number;\n"
        "  daftar_desa: string[];\n"
        "  puskesmas: string;\n"
        "  elevasi_min: number;\n"
        "  elevasi_max: number;\n"
        "  elevasi_rata: number;\n"
        "  jalan_km: number;\n"
        "  sungai_km: number;\n"
        "  color: string;\n"
        "  center: [number, number];\n"
        "  bbox: [number, number, number, number];\n"
        "}\n\n"
        "export interface LandCoverStat {\n"
        "  label: string;\n"
        "  areaKm2: number;\n"
        "  areaHa: number;\n"
        "  percent: number;\n"
        "  polygonCount: number;\n"
        "  color: string;\n"
        "}\n\n"
        "export interface ElevationZoneStat {\n"
        "  id: string;\n"
        "  label: string;\n"
        "  minM: number;\n"
        "  maxM: number;\n"
        "  color: string;\n"
        "  areaKm2: number;\n"
        "  areaHa: number;\n"
        "  percent: number;\n"
        "}\n\n"
        f"export const TALIABU_STATS = {json.dumps(stats_payload, indent=2, ensure_ascii=False)};\n"
    )
    OUT_TS.write_text(ts_code, encoding="utf-8")

    # Print exported sizes summary
    print("\n=== Exported File Sizes ===")
    total_bytes = 0
    for p in sorted(OUT_DATA.rglob("*")):
        if p.is_file():
            sz = p.stat().st_size
            total_bytes += sz
            if p.parent == OUT_DATA:
                print(f"  {p.name:30s}: {sz / 1024:7.1f} KB")
    dem_bytes = sum(p.stat().st_size for p in OUT_DEM.rglob("*.png"))
    print(f"  {'dem/ (39 PNG tiles)':30s}: {dem_bytes / 1024:7.1f} KB")
    print(f"  TOTAL public/data             : {total_bytes / 1024:7.1f} KB")


if __name__ == "__main__":
    main()
