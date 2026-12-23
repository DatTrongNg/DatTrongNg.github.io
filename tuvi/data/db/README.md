# Cơ sở dữ liệu tử vi

Nguồn: *Tử Vi Đẩu Số Toàn Thư* (bản Wikisource, CC BY-SA), dịch bằng AI. Cột "Nguồn" ghi `chương:dòng`, đếm từ 0, khớp với `data/books/toan-thu/toan-thu-<chương>.json`.

| Bảng | Nội dung | Xem nhanh |
|---|---|---|
| `cachcuc.json` | Cách cục: điều kiện máy đọc được, cung áp dụng, khi nào bị phá, tần suất | [csv](csv/cachcuc.csv) |
| `sao_cung.json` | Sao ở 11 cung (quyển 2), tách thành từng mệnh đề kèm điều kiện | [csv](csv/sao_cung.csv) |
| `menh_chi.json` | Sao ở Mệnh theo địa chi và can năm | [csv](csv/menh_chi.csv) |
| `dosang.json` | Độ sáng: bảng của trang và bảng Toàn Thư | [csv](csv/dosang.csv) |
| `sao.json` | Ngũ hành, hóa khí, ý nghĩa từng sao | [csv](csv/sao.csv) |
| `thaitue.json` | Sao tốt, xấu khi Thái Tuế tới từng cung (3-18) | [csv](csv/thaitue.csv) |
| `cung.json`, `thuatngu.json`, `quytrinh.json` | 12 cung, thuật ngữ, 7 bước | [cung](csv/cung.csv), [thuật ngữ](csv/thuatngu.csv) |
| `diem.json`, `phanvi.json` | Thang điểm **do trang đặt** và phân vị từ 60.000 lá ngẫu nhiên | |

## Chạy từ dòng lệnh

```
node tuvi/tools/luan.js --ngay 1/1/2000 --gio Dần --phai nam          # luận gọn, đủ 7 bước
node tuvi/tools/luan.js --ngay 1/1/2000 --phai nam --do --than "Tài Bạch"   # dò giờ sinh
node tuvi/tools/thongke.js                                            # tính lại phân vị, tần suất
```

Ký hiệu trong bản tóm tắt: `Thiên Lương(V≠H)` là bảng của trang nói vượng, Toàn Thư nói hãm; `·Lộc` là Hóa Lộc; `(mượn)` là lấy sao cung đối diện; số đứng riêng là phân vị.

## Chỗ do trang quy ước, không có trong sách

- Ngưỡng phá cách. Sách chỉ nói "thêm sát, Kỵ thì phá". Trang coi là phá khi tại cung có Hóa Kỵ hoặc từ 2 lục sát, hoặc cả tam phương tứ chính có từ 4 sát và Kỵ.
- Thang điểm dùng để tính phân vị.
- Vận hạn chia ba lớp: cung đại vận, tứ hóa đại vận, năm. Phần trăm cả vận gộp hai lớp đầu, so với đại vận của các lá số ngẫu nhiên.

Chưa có nghiên cứu nào cho thấy tử vi đoán đúng hơn ngẫu nhiên.
