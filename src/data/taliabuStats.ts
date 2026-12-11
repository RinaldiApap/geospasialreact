// Auto-generated from RBI50K_PULAU TALIABU_KUGI50.gdb by scripts/extract_rbi50k.py
export interface KecamatanStat {
  id: string;
  level: string;
  nama: string;
  ibukota: string;
  luas_rbi_km2: number;
  luas_rbi_ha: number;
  luas_bps_km2: number;
  persen_luas: number;
  penduduk: number;
  kepadatan: number;
  jumlah_desa: number;
  daftar_desa: string[];
  puskesmas: string;
  elevasi_min: number;
  elevasi_max: number;
  elevasi_rata: number;
  jalan_km: number;
  sungai_km: number;
  color: string;
  center: [number, number];
  bbox: [number, number, number, number];
}

export interface LandCoverStat {
  label: string;
  areaKm2: number;
  areaHa: number;
  percent: number;
  polygonCount: number;
  color: string;
}

export interface ElevationZoneStat {
  id: string;
  label: string;
  minM: number;
  maxM: number;
  color: string;
  areaKm2: number;
  areaHa: number;
  percent: number;
}

export const TALIABU_STATS = {
  "kabupaten": {
    "nama": "Kabupaten Pulau Taliabu",
    "provinsi": "Maluku Utara",
    "ibukota": "Bobong",
    "luasRbiKm2": 2978.72,
    "luasRbiHa": 297871.7,
    "luasRbiM2": 2978717031,
    "luasBpsKm2": 2674.3,
    "penduduk": 66985,
    "kepadatan": 22.5,
    "jumlahKecamatan": 8,
    "jumlahDesa": 71,
    "elevasiMinM": 1.6,
    "elevasiMaxM": 1381.3,
    "elevasiRataM": 367.3
  },
  "kecamatan": [
    {
      "id": "taliabu-utara",
      "level": "kecamatan",
      "nama": "Taliabu Utara",
      "ibukota": "Gela",
      "luas_rbi_km2": 731.94,
      "luas_rbi_ha": 73193.9,
      "luas_bps_km2": 807.85,
      "penduduk": 15210,
      "kepadatan": 20.8,
      "jumlah_desa": 19,
      "daftar_desa": [
        "Gela",
        "Airbulan",
        "Dege",
        "Minton",
        "Nunca",
        "Sahu",
        "Tikong",
        "Natangkuning",
        "Padang",
        "Wahe",
        "Jorjoga",
        "London",
        "Bua",
        "Nunu",
        "Mananga",
        "Ufung",
        "Tanjung Una",
        "Mabong",
        "Hai"
      ],
      "puskesmas": "Puskesmas Taliabu Utara (Gela)",
      "elevasi_min": 3.7,
      "elevasi_max": 1381.3,
      "elevasi_rata": 600.5,
      "jalan_km": 420.44,
      "sungai_km": 563.66,
      "color": "#10B981",
      "center": [
        124.68476,
        -1.72862
      ],
      "bbox": [
        124.47194,
        -1.82537,
        124.894,
        -1.57772
      ],
      "persen_luas": 24.6
    },
    {
      "id": "taliabu-barat",
      "level": "kecamatan",
      "nama": "Taliabu Barat",
      "ibukota": "Bobong",
      "luas_rbi_km2": 517.72,
      "luas_rbi_ha": 51772.0,
      "luas_bps_km2": 520.77,
      "penduduk": 17023,
      "kepadatan": 32.9,
      "jumlah_desa": 13,
      "daftar_desa": [
        "Bobong",
        "Holbota",
        "Wayo",
        "Kilong",
        "Kramat",
        "Merantijaya",
        "Talo",
        "Pancuran",
        "Belo",
        "Bidei",
        "Jorjefa",
        "Limbo",
        "Limpak"
      ],
      "puskesmas": "Puskesmas Bobong",
      "elevasi_min": 5.3,
      "elevasi_max": 1160.5,
      "elevasi_rata": 239.7,
      "jalan_km": 288.98,
      "sungai_km": 460.18,
      "color": "#0EA5E9",
      "center": [
        124.46854,
        -1.92206
      ],
      "bbox": [
        124.2831,
        -2.07343,
        124.60453,
        -1.71822
      ],
      "persen_luas": 17.4
    },
    {
      "id": "taliabu-timur",
      "level": "kecamatan",
      "nama": "Taliabu Timur",
      "ibukota": "Samuya",
      "luas_rbi_km2": 457.38,
      "luas_rbi_ha": 45737.6,
      "luas_bps_km2": 372.38,
      "penduduk": 3632,
      "kepadatan": 7.9,
      "jumlah_desa": 4,
      "daftar_desa": [
        "Samuya",
        "Parigi",
        "Penu",
        "Tubang"
      ],
      "puskesmas": "Puskesmas Samuya",
      "elevasi_min": 1.6,
      "elevasi_max": 867.0,
      "elevasi_rata": 137.8,
      "jalan_km": 177.42,
      "sungai_km": 246.55,
      "color": "#14B8A6",
      "center": [
        124.94848,
        -1.75537
      ],
      "bbox": [
        124.87581,
        -1.82722,
        125.32394,
        -1.65685
      ],
      "persen_luas": 15.4
    },
    {
      "id": "taliabu-selatan",
      "level": "kecamatan",
      "nama": "Taliabu Selatan",
      "ibukota": "Pancado",
      "luas_rbi_km2": 414.76,
      "luas_rbi_ha": 41476.0,
      "luas_bps_km2": 313.62,
      "penduduk": 8456,
      "kepadatan": 20.4,
      "jumlah_desa": 9,
      "daftar_desa": [
        "Pancado",
        "Bahu",
        "Bapenu",
        "Galebo",
        "Kilo",
        "Maluli",
        "Nggaki",
        "Nggoli",
        "Sumbong"
      ],
      "puskesmas": "Puskesmas Pencado",
      "elevasi_min": 11.0,
      "elevasi_max": 1259.9,
      "elevasi_rata": 327.5,
      "jalan_km": 220.26,
      "sungai_km": 312.59,
      "color": "#F59E0B",
      "center": [
        124.70443,
        -1.89948
      ],
      "bbox": [
        124.58099,
        -1.99715,
        124.83527,
        -1.80195
      ],
      "persen_luas": 13.9
    },
    {
      "id": "taliabu-timur-selatan",
      "level": "kecamatan",
      "nama": "Taliabu Timur Selatan",
      "ibukota": "Losseng",
      "luas_rbi_km2": 363.43,
      "luas_rbi_ha": 36343.3,
      "luas_bps_km2": 153.04,
      "penduduk": 5013,
      "kepadatan": 13.8,
      "jumlah_desa": 9,
      "daftar_desa": [
        "Losseng",
        "Kawalo",
        "Waisula",
        "Belo",
        "Sofan",
        "Kamaya",
        "Mantenga",
        "Waikoka",
        "Mantara"
      ],
      "puskesmas": "Puskesmas Losseng",
      "elevasi_min": 9.6,
      "elevasi_max": 836.2,
      "elevasi_rata": 260.4,
      "jalan_km": 111.37,
      "sungai_km": 220.43,
      "color": "#EF4444",
      "center": [
        125.12987,
        -1.86955
      ],
      "bbox": [
        124.91896,
        -1.94294,
        125.32686,
        -1.79613
      ],
      "persen_luas": 12.2
    },
    {
      "id": "taliabu-barat-laut",
      "level": "kecamatan",
      "nama": "Taliabu Barat Laut",
      "ibukota": "Nggele",
      "luas_rbi_km2": 189.15,
      "luas_rbi_ha": 18915.0,
      "luas_bps_km2": 188.69,
      "penduduk": 5538,
      "kepadatan": 29.3,
      "jumlah_desa": 5,
      "daftar_desa": [
        "Nggele",
        "Beringin Jaya",
        "Kasango",
        "Onemay",
        "Salati"
      ],
      "puskesmas": "Puskesmas Nggele",
      "elevasi_min": 9.1,
      "elevasi_max": 1119.4,
      "elevasi_rata": 467.2,
      "jalan_km": 173.76,
      "sungai_km": 195.43,
      "color": "#EC4899",
      "center": [
        124.41462,
        -1.81092
      ],
      "bbox": [
        124.33681,
        -1.88346,
        124.49662,
        -1.73483
      ],
      "persen_luas": 6.4
    },
    {
      "id": "tabona",
      "level": "kecamatan",
      "nama": "Tabona",
      "ibukota": "Tabona",
      "luas_rbi_km2": 155.42,
      "luas_rbi_ha": 15542.4,
      "luas_bps_km2": 155.52,
      "penduduk": 3563,
      "kepadatan": 22.9,
      "jumlah_desa": 7,
      "daftar_desa": [
        "Tabona",
        "Fayaunana",
        "Habunuha",
        "Kabunu",
        "Kataga",
        "Mekarjaya",
        "Wolio"
      ],
      "puskesmas": "Puskesmas Tabona",
      "elevasi_min": 14.9,
      "elevasi_max": 1036.8,
      "elevasi_rata": 343.9,
      "jalan_km": 51.32,
      "sungai_km": 80.37,
      "color": "#6366F1",
      "center": [
        124.87841,
        -1.86332
      ],
      "bbox": [
        124.81359,
        -1.92703,
        124.95252,
        -1.79908
      ],
      "persen_luas": 5.2
    },
    {
      "id": "lede",
      "level": "kecamatan",
      "nama": "Lede",
      "ibukota": "Lede",
      "luas_rbi_km2": 148.92,
      "luas_rbi_ha": 14891.7,
      "luas_bps_km2": 162.43,
      "penduduk": 8550,
      "kepadatan": 57.4,
      "jumlah_desa": 5,
      "daftar_desa": [
        "Lede",
        "Balohang",
        "Langganu",
        "Todoli",
        "Tolong"
      ],
      "puskesmas": "Puskesmas Lede",
      "elevasi_min": 7.3,
      "elevasi_max": 1029.3,
      "elevasi_rata": 309.2,
      "jalan_km": 148.55,
      "sungai_km": 172.08,
      "color": "#8B5CF6",
      "center": [
        124.46093,
        -1.74578
      ],
      "bbox": [
        124.33077,
        -1.82733,
        124.51699,
        -1.65951
      ],
      "persen_luas": 5.0
    }
  ],
  "penutupLahan": [
    {
      "label": "Hutan Rimba",
      "areaKm2": 2401.41,
      "areaHa": 240141.0,
      "percent": 80.45,
      "polygonCount": 146,
      "color": "#15803D"
    },
    {
      "label": "Perkebunan/Kebun",
      "areaKm2": 294.16,
      "areaHa": 29416.0,
      "percent": 9.85,
      "polygonCount": 156,
      "color": "#0D9488"
    },
    {
      "label": "Semak Belukar",
      "areaKm2": 141.01,
      "areaHa": 14101.0,
      "percent": 4.72,
      "polygonCount": 341,
      "color": "#65A30D"
    },
    {
      "label": "Tegalan/Ladang",
      "areaKm2": 55.16,
      "areaHa": 5516.0,
      "percent": 1.85,
      "polygonCount": 80,
      "color": "#CA8A04"
    },
    {
      "label": "Hutan Bakau/Mangrove",
      "areaKm2": 33.78,
      "areaHa": 3378.0,
      "percent": 1.13,
      "polygonCount": 26,
      "color": "#047857"
    },
    {
      "label": "Permukiman dan Tempat Kegiatan",
      "areaKm2": 12.19,
      "areaHa": 1219.0,
      "percent": 0.41,
      "polygonCount": 146,
      "color": "#E11D48"
    },
    {
      "label": "Tanah Kosong/Gundul",
      "areaKm2": 12.16,
      "areaHa": 1216.0,
      "percent": 0.41,
      "polygonCount": 97,
      "color": "#D97706"
    },
    {
      "label": "Danau/Situ",
      "areaKm2": 10.6,
      "areaHa": 1060.0,
      "percent": 0.36,
      "polygonCount": 23,
      "color": "#38BDF8"
    },
    {
      "label": "Rawa",
      "areaKm2": 10.18,
      "areaHa": 1018.0,
      "percent": 0.34,
      "polygonCount": 44,
      "color": "#0284C7"
    },
    {
      "label": "Sungai",
      "areaKm2": 10.11,
      "areaHa": 1011.0,
      "percent": 0.34,
      "polygonCount": 32,
      "color": "#2563EB"
    },
    {
      "label": "Padang Rumput",
      "areaKm2": 3.47,
      "areaHa": 347.0,
      "percent": 0.12,
      "polygonCount": 13,
      "color": "#84CC16"
    },
    {
      "label": "Pasir/Bukit Pasir Laut",
      "areaKm2": 0.53,
      "areaHa": 53.0,
      "percent": 0.02,
      "polygonCount": 4,
      "color": "#FDE047"
    },
    {
      "label": "Waduk",
      "areaKm2": 0.32,
      "areaHa": 32.0,
      "percent": 0.01,
      "polygonCount": 1,
      "color": "#0EA5E9"
    },
    {
      "label": "Jalan",
      "areaKm2": 0.08,
      "areaHa": 8.0,
      "percent": 0.0,
      "polygonCount": 1,
      "color": "#64748B"
    }
  ],
  "zonaElevasi": [
    {
      "id": "dataran-rendah",
      "label": "Dataran Rendah & Pesisir (0–100 m)",
      "minM": 0,
      "maxM": 100,
      "color": "#22C55E",
      "areaKm2": 1066.35,
      "areaHa": 106634.9,
      "percent": 35.7
    },
    {
      "id": "perbukitan-rendah",
      "label": "Perbukitan Rendah (100–300 m)",
      "minM": 100,
      "maxM": 300,
      "color": "#84CC16",
      "areaKm2": 720.67,
      "areaHa": 72066.6,
      "percent": 24.1
    },
    {
      "id": "perbukitan-tinggi",
      "label": "Perbukitan Menengah (300–600 m)",
      "minM": 300,
      "maxM": 600,
      "color": "#EAB308",
      "areaKm2": 540.05,
      "areaHa": 54005.0,
      "percent": 18.1
    },
    {
      "id": "dataran-tinggi",
      "label": "Dataran Tinggi (600–1.000 m)",
      "minM": 600,
      "maxM": 1000,
      "color": "#F97316",
      "areaKm2": 438.3,
      "areaHa": 43830.5,
      "percent": 14.7
    },
    {
      "id": "pegunungan",
      "label": "Pegunungan Puncak (>1.000 m)",
      "minM": 1000,
      "maxM": 2000,
      "color": "#B45309",
      "areaKm2": 187.01,
      "areaHa": 18700.9,
      "percent": 6.3
    }
  ],
  "infrastruktur": {
    "totalJalanKm": 1599.27,
    "jalanPerKelas": [
      {
        "kelas": "Jalan Lain",
        "panjangKm": 1175.82
      },
      {
        "kelas": "Jalan Lokal",
        "panjangKm": 353.65
      },
      {
        "kelas": "Jalan Setapak",
        "panjangKm": 69.8
      }
    ],
    "totalSungaiKm": 2256.62,
    "jumlahRuasSungai": 803,
    "totalPermukimanHa": 557.79,
    "jumlahKlasterPermukiman": 96,
    "totalDanauHa": 1112.77,
    "jumlahDanau": 18,
    "jumlahPulau": 127,
    "jumlahGunung": 27,
    "jumlahBukit": 13,
    "jumlahPuskesmas": 8,
    "jumlahRumahSakit": 1,
    "jumlahDermaga": 3,
    "jumlahJembatan": 2
  },
  "sumber": [
    "RBI Skala 1:50.000 KUGI 5.0 (RBI50K_PULAU TALIABU_KUGI50.gdb)",
    "BPS Kabupaten Pulau Taliabu Dalam Angka",
    "Kementerian Kesehatan RI (RSUD Bobong & 8 Puskesmas)"
  ]
};
