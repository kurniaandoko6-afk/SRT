# Security Specification — SRT-DiHatiKu (Google Sign-In Allowlist)

## 1. Data Invariants
1. Default-deny catch-all at root (`match /{document=**} { allow read, write: if false; }`).
2. Only verified Google accounts (`request.auth.token.email_verified == true`) that are either the bootstrap Admin (`kurniaandoko6@gmail.com`) or listed as `aktif == true` in `/akunPengguna/{email}` can access any school collection.
3. Unregistered Google accounts can only `get` their own `/akunPengguna/{userEmail}` document to display an access-denied message; they cannot list users or read/write any school records.
4. Only Admin can create, modify, deactivate, or delete accounts in `/akunPengguna`, and the root bootstrap Admin (`kurniaandoko6@gmail.com`) cannot be deleted or downgraded.
5. Only Guru or Admin can create/update `/presensiQR` and `/sesiScan`.
6. Only Wali Asuh, Wali Asrama, or Admin can create/update `/statusAsrama`, `/dataHaid`, and `/documents`.
7. Only Admin can create/update/delete master collections (`siswa`, `guru`, `waliAsuh`, `waliAsrama`, `tendik`, `kelas`, `mapel`, `jadwal`, `settings`) or delete records in operational collections.
8. Every write validates allowed & required keys, strict types, string/list size limits, safe ID regex, and server timestamp integrity (`updatedAt == request.time`).

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unverified Admin Spoof**: `{ auth: { email: "kurniaandoko6@gmail.com", email_verified: false } }` reading `/siswa`.
2. **Unregistered Google User Read**: Verified `stranger@gmail.com` listing `/siswa`.
3. **Deactivated Account Access**: Registered `guru@gmail.com` with `aktif: false` writing `/presensiQR`.
4. **Self-Role Escalation**: Non-admin user updating own `/akunPengguna/guru@gmail.com` with `{ role: "Admin" }`.
5. **Root Admin Deletion**: Admin attempting `delete /akunPengguna/kurniaandoko6@gmail.com`.
6. **Shadow Field Injection**: Admin creating `/siswa/s1` with extra ghost field `{ isSuperUser: true }`.
7. **ID Poisoning**: Creating `/kelas/` with a 300-character ID or slashes/special chars.
8. **Guru Writing Dorm Status**: `Guru` creating `/statusAsrama/sa1`.
9. **Wali Asuh Writing Master Siswa**: `Wali Asuh` updating `/siswa/s1`.
10. **Oversized Document Upload**: `Wali Asrama` uploading `/documents/d1` with `dataUrl` exceeding 900,000 chars.
11. **Timestamp Forgery**: Creating `/statusAsrama/sa1` with client-picked `updatedAt: "2020-01-01T00:00:00Z"`.
12. **Array Overflow**: Creating `/siswa/s1` with `waliAsuhIds` containing 50 entries (> max 10).
