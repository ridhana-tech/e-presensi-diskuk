/**
 * Helper API Frontend - Presensi PJLP DISKUK
 * Menghubungkan HTML/CSS/JS murni ke Web App Google Apps Script
 */

const API_CONFIG = {
  GAS_WEB_APP_URL: "https://script.google.com/macros/s/AKfycbxQudzAPHTfFPQRFZqAKFGjEUh06IDRZfKnapVVNstTOsxlzegSI-OmEhO1rbAmvCg-1w/exec",
  STORAGE_USER_KEY: "presensi_pjlp_user_v1",
  STORAGE_DEVICE_KEY: "presensi_pjlp_device_id_v1"
};

function getOrCreateDeviceId() {
  let deviceId = localStorage.getItem(API_CONFIG.STORAGE_DEVICE_KEY);
  if (!deviceId) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      deviceId = "DEV-" + window.crypto.randomUUID();
    } else {
      deviceId = "DEV-" + Date.now() + "-" + Math.random().toString(36).substring(2, 10).toUpperCase();
    }
    localStorage.setItem(API_CONFIG.STORAGE_DEVICE_KEY, deviceId);
  }
  return deviceId;
}

function saveSessionUser(user) {
  localStorage.setItem(API_CONFIG.STORAGE_USER_KEY, JSON.stringify(user));
}

function getSessionUser() {
  try {
    const raw = localStorage.getItem(API_CONFIG.STORAGE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function clearSessionUser() {
  localStorage.removeItem(API_CONFIG.STORAGE_USER_KEY);
}

function ensureGasUrlConfigured() {
  if (
    !API_CONFIG.GAS_WEB_APP_URL ||
    API_CONFIG.GAS_WEB_APP_URL.indexOf("MASUKKAN_URL_WEB_APP") === 0
  ) {
    throw new Error("URL Web App Google Apps Script belum diisi pada API_CONFIG.GAS_WEB_APP_URL.");
  }
}

async function gasGet(action, params = {}) {
  ensureGasUrlConfigured();
  const url = new URL(API_CONFIG.GAS_WEB_APP_URL);
  url.searchParams.set("action", action);

  Object.keys(params).forEach(key => {
    if (params[key] !== undefined && params[key] !== null && params[key] !== "") {
      url.searchParams.set(key, String(params[key]));
    }
  });

  const response = await fetch(url.toString(), {
    method: "GET",
    redirect: "follow"
  });

  const data = await response.json();
  if (!data || data.ok === false) {
    throw new Error((data && data.error) || "Gagal memuat data dari server.");
  }
  return data;
}

async function gasPost(action, payload = {}) {
  ensureGasUrlConfigured();
  const body = Object.assign({ action: action }, payload);

  // Menggunakan text/plain agar kompatibel dengan Google Apps Script tanpa preflight CORS
  const response = await fetch(API_CONFIG.GAS_WEB_APP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(body),
    redirect: "follow"
  });

  const data = await response.json();
  if (!data || data.ok === false) {
    throw new Error((data && data.error) || "Gagal mengirim data ke server.");
  }
  return data;
}

const PresensiAPI = {
  async login(noHp, password) {
    const deviceId = getOrCreateDeviceId();
    const res = await gasPost("login", {
      no_hp: noHp,
      password: password,
      device_id: deviceId
    });
    if (res.user) {
      saveSessionUser(res.user);
    }
    return res;
  },

  logout() {
    clearSessionUser();
  },

  getUser() {
    return getSessionUser();
  },

  async getBeranda(idPegawai) {
    return gasGet("getBeranda", { id_pegawai: idPegawai });
  },

  async getRekap(idPegawai, tahun, bulan) {
    return gasGet("getRekap", {
      id_pegawai: idPegawai,
      tahun: tahun,
      bulan: bulan
    });
  },

  async submitPresensi({ id_pegawai, foto_base64, keterangan = "", latitude = "", longitude = "" }) {
    return gasPost("submitPresensi", {
      id_pegawai: id_pegawai,
      foto_base64: foto_base64,
      keterangan: keterangan,
      latitude: latitude,
      longitude: longitude
    });
  },

  async getIzin(idPegawai, tahun, bulan) {
    return gasGet("getIzin", {
      id_pegawai: idPegawai,
      tahun: tahun,
      bulan: bulan
    });
  },

  async submitIzin({
    id_pegawai,
    jenis_izin,
    tanggal_mulai,
    tanggal_selesai,
    keterangan,
    file_base64 = "",
    nama_file = "",
    mime_type = ""
  }) {
    return gasPost("submitIzin", {
      id_pegawai: id_pegawai,
      jenis_izin: jenis_izin,
      tanggal_mulai: tanggal_mulai,
      tanggal_selesai: tanggal_selesai,
      keterangan: keterangan,
      file_base64: file_base64,
      nama_file: nama_file,
      mime_type: mime_type
    });
  },

  async changePassword(idPegawai, oldPassword, newPassword) {
    return gasPost("changePassword", {
      id_pegawai: idPegawai,
      old_password: oldPassword,
      new_password: newPassword
    });
  },

  async getAtasanData(idAtasan, tahun, bulan) {
    const params = new URLSearchParams({
        action: "getAtasanData",
        id_atasan: idAtasan
        });
        if (tahun !== undefined && tahun !== null && tahun !== "") params.set("tahun", tahun);
        if (bulan !== undefined && bulan !== null && bulan !== "") params.set("bulan", bulan);
        return await this._get(params);
    },

    async validasiDinasLuar(idPresensi, statusValidasi, idAtasan) {
    return await this._post({
        action: "validasiDinasLuar",
        id_presensi: idPresensi,
        status_validasi: statusValidasi,
        id_atasan: idAtasan
    });
    },

    async validasiIzin(idIzin, statusValidasi, idAtasan) {
    return await this._post({
        action: "validasiIzin",
        id_izin: idIzin,
        status_validasi: statusValidasi,
        id_atasan: idAtasan
    });
    },

    async getAdminData(tahun, bulan) {
        const params = new URLSearchParams({ action: "getAdminData" });
        if (tahun !== undefined && tahun !== null && tahun !== "") params.set("tahun", tahun);
        if (bulan !== undefined && bulan !== null && bulan !== "") params.set("bulan", bulan);
        return await this._get(params);
        },

        async resetDeviceLock(idPegawai) {
        return await this._post({
            action: "resetDeviceLock",
            id_pegawai: idPegawai
        });
        },

        async upsertPegawaiAdmin(pegawaiPayload) {
        return await this._post(Object.assign({ action: "upsertPegawaiAdmin" }, pegawaiPayload));
        },
};