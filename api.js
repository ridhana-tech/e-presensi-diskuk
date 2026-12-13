/**
 * Helper API Frontend - Presensi PJLP DISKUK
 * Menghubungkan HTML/CSS/JS murni ke Web App Google Apps Script
 */
const USER_STORAGE_KEY = "presensi_pjlp_user_v1";
const DEVICE_STORAGE_KEY = "presensi_pjlp_device_id_v1";
const GAS_URL_STORAGE_KEY = "presensi_pjlp_gas_url_v1";

// Isi langsung URL Web App Google Apps Script (/exec) bila ingin bypass /api/config
const DEFAULT_GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxQudzAPHTfFPQRFZqAKFGjEUh06IDRZfKnapVVNstTOsxlzegSI-OmEhO1rbAmvCg-1w/exec";

let resolvedGasUrl =
  (typeof window !== "undefined" && window.GAS_WEB_APP_URL) ||
  DEFAULT_GAS_WEB_APP_URL ||
  localStorage.getItem(GAS_URL_STORAGE_KEY) ||
  "";

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_STORAGE_KEY);
  if (!id) {
    id = "DEV-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).substring(2, 8).toUpperCase();
    localStorage.setItem(DEVICE_STORAGE_KEY, id);
  }
  return id;
}

async function ensureGasUrlConfigured() {
  if (resolvedGasUrl) return resolvedGasUrl;

  try {
    const resp = await fetch("/api/config", { cache: "no-store" });
    if (resp.ok) {
      const cfg = await resp.json();
      if (cfg && cfg.gasWebAppUrl) {
        resolvedGasUrl = String(cfg.gasWebAppUrl).trim();
        localStorage.setItem(GAS_URL_STORAGE_KEY, resolvedGasUrl);
        return resolvedGasUrl;
      }
    }
  } catch (_) {
    // Abaikan jika berjalan tanpa endpoint /api/config
  }

  throw new Error("URL Web App Google Apps Script belum dikonfigurasi.");
}

async function gasGet(action, params = {}) {
  const baseUrl = await ensureGasUrlConfigured();
  const url = new URL(baseUrl);
  url.searchParams.set("action", action);

  Object.keys(params).forEach((key) => {
    const val = params[key];
    if (val !== undefined && val !== null && val !== "") {
      url.searchParams.set(key, String(val));
    }
  });

  const resp = await fetch(url.toString(), {
    method: "GET",
    redirect: "follow",
    cache: "no-store"
  });

  if (!resp.ok) {
    throw new Error("Gagal menghubungi server (HTTP " + resp.status + ").");
  }

  const data = await resp.json();
  if (!data || data.ok === false) {
    throw new Error((data && data.error) || "Permintaan GET ditolak server.");
  }
  return data;
}

async function gasPost(action, payload = {}) {
  const baseUrl = await ensureGasUrlConfigured();
  const body = Object.assign({ action: action }, payload);

  const resp = await fetch(baseUrl, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    throw new Error("Gagal mengirim data ke server (HTTP " + resp.status + ").");
  }

  const data = await resp.json();
  if (!data || data.ok === false) {
    throw new Error((data && data.error) || "Permintaan POST ditolak server.");
  }
  return data;
}

const PresensiAPI = {
  getUser() {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  },

  setUser(userObj) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
  },

  logout() {
    localStorage.removeItem(USER_STORAGE_KEY);
  },

  getRedirectPathByRole(user) {
    const role = String((user && user.role) || "Pegawai").trim().toLowerCase();
    if (role === "admin") return "admin/admin.html";
    if (role === "atasan") return "atasan/Atasan-Beranda.html";
    return "pegawai/beranda.html";
  },

  async login(noHp, password) {
    const deviceId = getDeviceId();
    const res = await gasPost("login", {
      no_hp: noHp,
      password: password,
      device_id: deviceId
    });
    if (res.user) {
      this.setUser(res.user);
    }
    return res;
  },

  async getBeranda(idPegawai) {
    return gasGet("getBeranda", { id_pegawai: idPegawai });
  },

  async getRekap(idPegawai, tahun, bulan) {
    const params = { id_pegawai: idPegawai };
    if (tahun !== undefined && tahun !== null && tahun !== "") params.tahun = tahun;
    if (bulan !== undefined && bulan !== null && bulan !== "") params.bulan = bulan;
    return gasGet("getRekap", params);
  },

  async submitPresensi(payload) {
    return gasPost("submitPresensi", payload);
  },

  async getIzin(idPegawai) {
    return gasGet("getIzin", { id_pegawai: idPegawai });
  },

  async submitIzin(payload) {
    return gasPost("submitIzin", payload);
  },

  async changePassword(idPegawai, passwordLama, passwordBaru) {
    return gasPost("changePassword", {
      id_pegawai: idPegawai,
      password_lama: passwordLama,
      password_baru: passwordBaru
    });
  },

  async getAtasanData(idAtasan, tahun, bulan) {
    const params = { id_atasan: idAtasan };
    if (tahun !== undefined && tahun !== null && tahun !== "") params.tahun = tahun;
    if (bulan !== undefined && bulan !== null && bulan !== "") params.bulan = bulan;
    return gasGet("getAtasanData", params);
  },

  async validasiDinasLuar(idPresensi, statusValidasi, idAtasan) {
    return gasPost("validasiDinasLuar", {
      id_presensi: idPresensi,
      status_validasi: statusValidasi,
      id_atasan: idAtasan
    });
  },

  async validasiIzin(idIzin, statusValidasi, idAtasan) {
    return gasPost("validasiIzin", {
      id_izin: idIzin,
      status_validasi: statusValidasi,
      id_atasan: idAtasan
    });
  },

  async getAdminData(tahun, bulan) {
    const params = {};
    if (tahun !== undefined && tahun !== null && tahun !== "") params.tahun = tahun;
    if (bulan !== undefined && bulan !== null && bulan !== "") params.bulan = bulan;
    return gasGet("getAdminData", params);
  },

  async resetDeviceLock(idPegawai) {
    return gasPost("resetDeviceLock", {
      id_pegawai: idPegawai
    });
  },

  async upsertPegawaiAdmin(pegawaiPayload) {
    return gasPost("upsertPegawaiAdmin", pegawaiPayload);
  }
};