# Undian Kelompok

Website pembagi kelompok acak untuk tugas kuliah/sekolah. Masukkan daftar siswa,
tentukan jumlah kelompok, lalu aplikasi membaginya secara acak dengan ukuran
kelompok yang seimbang (selisih maksimal 1 orang) dan memilih ketua kelompok
secara acak dari tiap kelompok.

Contoh: 27 siswa untuk 8 kelompok → 3 kelompok berisi 4 orang dan 5 kelompok
berisi 3 orang.

## Fitur

- Input siswa lewat paste teks, tambah manual, atau impor **Excel (.xlsx) / CSV / TXT**
- Slider + input jumlah kelompok dengan pratinjau distribusi ukuran kelompok
- Ketua kelompok terpilih acak, bisa diacak ulang per kelompok atau semua kelompok
- Hasil bisa disalin, diunduh sebagai `.txt`, dan dicetak/di​simpan sebagai PDF
- 100% diproses di browser — tidak ada data yang dikirim ke server

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

## Build produksi

```bash
npm run build
```

Dibangun dengan React + TypeScript + Vite, ikon Lucide, dan SheetJS untuk membaca file Excel/CSV.
