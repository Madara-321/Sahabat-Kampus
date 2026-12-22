# Sahabat Kampus

## Coba di komputer
1. Pasang Node.js 18 atau lebih baru.
2. Di folder ini jalankan (ganti RAHASIA123 dengan kode Anda):
   - Windows (CMD): `set "KODE_DOSEN=RAHASIA123" && node server.js`
   - Mac/Linux: `KODE_DOSEN=RAHASIA123 node server.js`
3. Buka http://localhost:3000

## Agar bisa diakses banyak orang
Upload ke VPS atau hosting yang mendukung Node.js, atur variabel KODE_DOSEN, jalankan `npm start`.
- Wajib HTTPS agar kamera scan QR berfungsi dan password aman.
- Folder `data/` menyimpan semua data: harus di penyimpanan permanen dan rutin dibackup.

## Batasan
Kode absen masih bisa dibaca mahasiswa yang paham teknis, belum ada lupa password
dan pembatasan percobaan login. Perbaiki dulu sebelum dipakai resmi.

## Data permanen dengan Supabase
Isi variabel `SUPABASE_URL` (Project URL) dan `SUPABASE_KEY` (secret key) di Render.
Jangan pernah menaruh secret key di GitHub. Tanpa keduanya, data disimpan di folder `data/`.
