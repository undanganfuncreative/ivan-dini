/**
 * Halaman pengirim undangan (kirim.html).
 *
 * Membuat link bernama dan pesan WhatsApp untuk tiap tamu. Pesan tidak pernah
 * terkirim sendiri: WhatsApp dibuka dengan pesan terisi, lalu pengirim menekan
 * tombol kirim di sana.
 *
 * Daftar tamu, isi pesan, dan tanda "sudah dikirim" hanya disimpan di
 * localStorage perangkat yang dipakai.
 */
(function () {
  "use strict";

  var URL_UNDANGAN = "https://undanganfuncreative.github.io/ivan-dini/";
  var KUNCI_SIMPAN = "kirim-undangan-ivan-dinni";
  var SAPAAN_GRUP = "Bapak/Ibu/Saudara/i";
  var PESAN_AWAL = [
    "Assalamu'alaikum Wr. Wb.",
    "",
    "Kepada Yth.",
    "*{nama}*",
    "",
    "Dengan memohon rahmat Allah SWT, kami mengundang Bapak/Ibu/Saudara/i untuk hadir di pernikahan kami:",
    "",
    "*Ivan & Dinni*",
    "Kamis, 7 Januari 2027",
    "",
    "Detail acara dan lokasi ada di undangan berikut:",
    "{link}",
    "",
    "Merupakan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.",
    "",
    "Wassalamu'alaikum Wr. Wb.",
    "Ivan & Dinni",
  ].join("\n");

  /* 1. Data tersimpan */

  var data = { daftar: "", pesan: PESAN_AWAL, terkirim: {} };
  var saring = "belum";

  function el(id) {
    return document.getElementById(id);
  }

  function muat() {
    try {
      var isi = JSON.parse(localStorage.getItem(KUNCI_SIMPAN) || "{}");
      if (typeof isi.daftar === "string") data.daftar = isi.daftar;
      if (typeof isi.pesan === "string") data.pesan = isi.pesan;
      if (isi.terkirim) data.terkirim = isi.terkirim;
    } catch (e) {
      el("peringatan-simpan").hidden = false;
    }
  }

  function simpan() {
    try {
      localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(data));
    } catch (e) {
      el("peringatan-simpan").hidden = false;
    }
  }

  /* 2. Membaca daftar tamu */

  // nomor di akhir baris: 08.., 628.., +.., atau 8.. (nol hilang dari Excel)
  var NOMOR_DI_AKHIR =
    /^(?:(.*?)[\s,;|:]+)?(\(?(?:\+\d|(?:62|0)?[\s.-]*8)[\d\s().-]{7,})$/;
  // nomor yang kurang lengkap, mis. "Pak Budi, 0812"; "Alumni 2012" tidak ikut
  var NOMOR_KURANG =
    /\d{6,}|(?:[,;|:]\s*|\s(?=\+|0\d|628))\+?[\d\s().-]{3,}$/;
  var NOMOR_DI_AWAL = /^(\+?\d[\d\s().-]{7,}\d)[\s,;|:]+(\D.*)$/;

  // hasil: 628xxxx, atau "" bila bukan nomor yang wajar
  function rapikanNomor(teks) {
    var angka = teks.replace(/\D/g, "");
    var luarNegeri = teks.trim().charAt(0) === "+" && !/^62/.test(angka);

    if (luarNegeri) return /^\d{8,15}$/.test(angka) ? angka : "";

    angka = angka.replace(/^(?:620|62|0)?(?=8)/, "62");
    return /^628\d{7,11}$/.test(angka) ? angka : "";
  }

  function bacaBaris(baris) {
    var teks = baris.replace(/\s+/g, " ").trim();
    var cocok = teks.match(NOMOR_DI_AKHIR);
    var nama = teks;
    var nomorAsli = "";

    if (cocok) {
      nama = cocok[1] || "";
      nomorAsli = cocok[2];
    } else if ((cocok = teks.match(NOMOR_DI_AWAL))) {
      nama = cocok[2];
      nomorAsli = cocok[1];
    }

    nama = nama.replace(/^[\s,;|:]+|[\s,;|:]+$/g, "");
    var nomor = nomorAsli ? rapikanNomor(nomorAsli) : "";
    var masalah = "";

    if (!nama) masalah = "namanya belum diisi";
    else if (nomorAsli ? !nomor : NOMOR_KURANG.test(teks))
      masalah = "nomornya sepertinya salah atau kurang lengkap";

    return {
      nama: nama,
      nomor: nomor,
      masalah: masalah,
      kunci: nomor || "nama:" + nama.toLowerCase(),
    };
  }

  function bacaDaftar() {
    var tamu = [];
    var masalah = [];
    var barisKunci = {};

    data.daftar.split("\n").forEach(function (baris, i) {
      if (!baris.trim()) return;

      var orang = bacaBaris(baris);
      var label = "Baris " + (i + 1) + " (" + baris.trim() + "): ";

      if (orang.masalah) {
        masalah.push(label + orang.masalah + ".");
      } else if (barisKunci[orang.kunci]) {
        masalah.push(
          label + "sama dengan baris " + barisKunci[orang.kunci] + ", dilewati.",
        );
      } else {
        barisKunci[orang.kunci] = i + 1;
        tamu.push(orang);
      }
    });

    return { tamu: tamu, masalah: masalah };
  }

  /* 3. Link dan pesan */

  // tanda baca ikut dikodekan supaya link tidak terpotong di WhatsApp
  // (mis. titik di akhir "S.Pd.") dan tidak dianggap format tebal/miring
  function kodekanNama(nama) {
    return encodeURIComponent(nama)
      .replace(/[.!~*'()_-]/g, function (c) {
        return "%" + c.charCodeAt(0).toString(16).toUpperCase();
      })
      .replace(/%20/g, "+");
  }

  function buatLink(nama) {
    return nama ? URL_UNDANGAN + "?to=" + kodekanNama(nama) : URL_UNDANGAN;
  }

  function buatPesan(nama) {
    return data.pesan
      .split("{nama}")
      .join(nama || SAPAAN_GRUP)
      .split("{link}")
      .join(buatLink(nama));
  }

  function buatLinkWhatsApp(orang) {
    return (
      "https://wa.me/" +
      orang.nomor +
      "?text=" +
      encodeURIComponent(buatPesan(orang.nama))
    );
  }

  function salin(teks, tombol) {
    var semula = tombol.textContent;

    function kabari(pesan) {
      tombol.textContent = pesan;
      setTimeout(function () {
        tombol.textContent = semula;
      }, 1500);
    }

    if (!navigator.clipboard) {
      window.prompt("Salin pesan ini:", teks);
      return;
    }
    navigator.clipboard.writeText(teks).then(
      function () {
        kabari("Tersalin");
      },
      function () {
        window.prompt("Salin pesan ini:", teks);
      },
    );
  }

  /* 4. Tampilan */

  function buat(tag, kelas, teks) {
    var e = document.createElement(tag);
    if (kelas) e.className = kelas;
    if (teks) e.textContent = teks;
    return e;
  }

  function formatNomor(nomor) {
    if (!nomor) return "Pilih kontaknya nanti di WhatsApp";
    if (!/^62/.test(nomor)) return "+" + nomor;
    return ("0" + nomor.slice(2)).replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
  }

  function formatWaktu(waktu) {
    return new Date(waktu).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function tandai(orang, sudah) {
    if (sudah) data.terkirim[orang.kunci] = Date.now();
    else delete data.terkirim[orang.kunci];
    simpan();
    gambar();
  }

  function buatBarisTamu(orang) {
    var waktu = data.terkirim[orang.kunci];
    var li = buat("li", waktu ? "is-terkirim" : "");
    var info = buat("div", "tamu__info");
    var aksi = buat("div", "tamu__aksi");

    info.appendChild(buat("strong", "", orang.nama));
    info.appendChild(buat("span", "", formatNomor(orang.nomor)));
    if (waktu) {
      info.appendChild(
        buat("span", "tamu__status", "Dikirim " + formatWaktu(waktu)),
      );
    }

    var kirim = buat("a", "tombol", waktu ? "Kirim lagi" : "Kirim");
    kirim.href = buatLinkWhatsApp(orang);
    kirim.target = "whatsapp"; // di komputer memakai satu tab yang sama
    kirim.setAttribute("aria-label", kirim.textContent + " ke " + orang.nama);
    kirim.addEventListener("click", function () {
      // tunggu WhatsApp terbuka dulu, baru baris ini dipindah ke "Sudah"
      setTimeout(function () {
        tandai(orang, true);
      }, 400);
    });
    aksi.appendChild(kirim);

    var tombolSalin = buat("button", "tombol tombol--garis", "Salin");
    tombolSalin.type = "button";
    tombolSalin.setAttribute("aria-label", "Salin pesan untuk " + orang.nama);
    tombolSalin.addEventListener("click", function () {
      salin(buatPesan(orang.nama), tombolSalin);
    });
    aksi.appendChild(tombolSalin);

    var tanda = buat(
      "button",
      "tombol tombol--teks",
      waktu ? "Belum terkirim" : "Tandai sudah",
    );
    tanda.type = "button";
    tanda.addEventListener("click", function () {
      tandai(orang, !waktu);
    });
    aksi.appendChild(tanda);

    li.appendChild(info);
    li.appendChild(aksi);
    return li;
  }

  function gambar() {
    var hasil = bacaDaftar();
    var jumlah = hasil.tamu.length;
    var sudah = hasil.tamu.filter(function (o) {
      return data.terkirim[o.kunci];
    }).length;
    var hitungan = { belum: jumlah - sudah, sudah: sudah, semua: jumlah };
    var judul = { belum: "Belum", sudah: "Sudah", semua: "Semua" };

    el("ringkasan").textContent = jumlah
      ? sudah + " dari " + jumlah + " undangan sudah dikirim"
      : "Belum ada tamu di daftar.";
    el("kemajuan").max = jumlah || 1;
    el("kemajuan").value = sudah;

    el("masalah").replaceChildren.apply(
      el("masalah"),
      hasil.masalah.map(function (teks) {
        return buat("li", "", teks);
      }),
    );

    document.querySelectorAll("[data-saring]").forEach(function (tombol) {
      var jenis = tombol.dataset.saring;
      tombol.textContent = judul[jenis] + " (" + hitungan[jenis] + ")";
      tombol.setAttribute("aria-pressed", String(jenis === saring));
    });

    var tampil = hasil.tamu.filter(function (o) {
      return saring === "semua" || !!data.terkirim[o.kunci] === (saring === "sudah");
    });
    el("tamu").replaceChildren.apply(el("tamu"), tampil.map(buatBarisTamu));

    el("kosong").hidden = tampil.length > 0;
    el("kosong").textContent = !jumlah
      ? "Isi daftar tamu di langkah 1 dulu."
      : saring === "belum"
        ? "Semua undangan sudah dikirim."
        : "Belum ada yang dikirim.";

    var kurang = ["{nama}", "{link}"].filter(function (kode) {
      return data.pesan.indexOf(kode) === -1;
    });
    el("peringatan-pesan").hidden = !kurang.length;
    el("peringatan-pesan").textContent =
      "Pesan ini belum memuat " + kurang.join(" dan ") + ".";
  }

  /* 5. Mulai */

  muat();
  el("daftar").value = data.daftar;
  el("pesan").value = data.pesan;
  el("langkah-daftar").open = !data.daftar.trim();

  el("daftar").addEventListener("input", function () {
    data.daftar = this.value;
    simpan();
    gambar();
  });

  el("pesan").addEventListener("input", function () {
    data.pesan = this.value;
    simpan();
    gambar();
  });

  el("pesan-awal").addEventListener("click", function () {
    if (!window.confirm("Ganti isi pesan dengan pesan awal?")) return;
    data.pesan = el("pesan").value = PESAN_AWAL;
    simpan();
    gambar();
  });

  document.querySelectorAll("[data-saring]").forEach(function (tombol) {
    tombol.addEventListener("click", function () {
      saring = tombol.dataset.saring;
      gambar();
    });
  });

  el("salin-grup").addEventListener("click", function () {
    salin(buatPesan(""), this);
  });

  gambar();
})();
