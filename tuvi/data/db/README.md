# Cơ sở dữ liệu tử vi

Nguồn: *Tử Vi Đẩu Số Toàn Thư* (bản Wikisource, CC BY-SA), dịch bằng AI rồi hiệu đính. Cột "Nguồn" ghi `chương:dòng`, đếm từ 0, khớp với `data/books/toan-thu/toan-thu-<chương>.json`. Máy tính hết từ lập lá tới điểm và xếp hạng bằng các bảng dưới đây; AI chỉ viết lời bình ở bước cuối.

| Bảng | Nội dung | Xem nhanh |
|---|---|---|
| `sao_cung.json` | Lời sách cho từng sao ở 11 cung (quyển 2), tách thành mệnh đề kèm điều kiện. `v`: 1 khen, −1 chê, 0 nửa nọ nửa kia, null không khen không chê. `b`: phần bù để điểm theo sát lời sách | [csv](csv/sao_cung.csv) |
| `menh_chi.json` | Sao ở Mệnh theo địa chi và can năm | [csv](csv/menh_chi.csv) |
| `cachcuc.json` | 158 cách cục: điều kiện máy đọc được, cung áp dụng, khi nào bị phá; `hang` thượng, trung, hạ; `v` vector, `k` trọng số | [csv](csv/cachcuc.csv) |
| `vector.json` | Vector Quý, Phú, Phúc, Hòa của từng sao và đôi sao, vector của từng cung, trọng số xung chiếu, tam hợp, nhị hợp. Học từ lời khen chê ở hai bảng đầu | [csv](csv/vector_sao.csv) |
| `diem.json` | Các quy ước sách không cho đủ dữ liệu để học: Tuần, Triệt, vô chính diệu, kẹp, vận | |
| `dao.json` | 40 bảng vector học lại từ câu sách lấy mẫu lại, để biết mức của một cung có chắc không | |
| `phanvi.json` | Mốc phân vị của từng cung, từng chiều, đại vận, tầm vóc; tính từ 60.000 lá ngẫu nhiên | |
| `phu.json` | Chữ Hán, lời dịch, lời chú của mọi dòng sách được dẫn; tạo bằng `node tuvi/tools/phu.js`, chạy lại khi sửa bản dịch | |
| `bosao.json` | Các bộ sao để liệt kê hội chiếu | |
| `dosang.json` | Độ sáng: bảng của trang và bảng Toàn Thư | [csv](csv/dosang.csv) |
| `sao.json` | Ngũ hành, hóa khí, ý nghĩa từng sao | [csv](csv/sao.csv) |
| `thaitue.json` | Sao tốt, xấu khi Thái Tuế tới từng cung (3-18) | [csv](csv/thaitue.csv) |
| `cung.json`, `thuatngu.json`, `quytrinh.json` | 12 cung, thuật ngữ, các bước | [cung](csv/cung.csv), [thuật ngữ](csv/thuatngu.csv) |

Nơi sinh ở `data/noisinh.json`: kinh độ, múi giờ, miền Bắc hay Nam. Giờ đồng hồ đổi ra giờ mặt trời ở `js/noisinh.js` và `js/engine.js`.

## Chạy từ dòng lệnh

```
node tuvi/tools/luan.js --ngay 1/1/2000 --luc 04:30 --noi "Đà Nẵng" --phai nam        # hồ sơ gọn
node tuvi/tools/luan.js --ngay 1/1/2000 --gio Dần --phai nam --ai                     # hồ sơ kèm lời dặn cho AI
node tuvi/tools/luan.js --ngay 1/1/2000 --gio Dần --phai nam --soat loi.json          # soát lời AI trả về
node tuvi/tools/luan.js --ngay 1/1/2000 --phai nam --do --than "Tài Bạch"             # dò giờ sinh
node tuvi/tools/kiemtra.js                                                            # kiểm tra toàn hệ thống
```

Sửa nhãn khen chê, điều kiện cách cục hoặc quy ước thì học và tính lại theo đúng thứ tự:

```
python3 tuvi/tools/hoc.py          # học vector từ lời sách, tạo 40 bảng học lại
node tuvi/tools/hieuchuan.js       # trọng số cách cục, mốc phân vị, xuất csv
node tuvi/tools/kiemtra.js
```

Bậc của Mệnh (thượng thượng, thượng thứ, trung, phá cách, hạ cách) là nhãn có hay không đủ điều kiện theo 3-0:10–17 và 3-1:0–3, chỉ xét Mệnh và ba cung chiếu; luật ở hàm `bacSach` trong `js/luan.js`. Điểm không dùng tới nhãn này.

Ký hiệu trong hồ sơ: `Thiên Lương(V≠H)` là bảng của trang nói vượng, Toàn Thư nói hãm; `·Lộc` là Hóa Lộc; số đứng riêng là phân vị.

## Chỗ do trang quy ước, không có trong sách

- Ngưỡng phá cách. Sách chỉ nói "thêm sát, Kỵ thì phá". Trang coi là phá khi tại cung có Hóa Kỵ hoặc từ 2 lục sát, hoặc cả tam phương tứ chính có từ 4 sát và Kỵ.
- Các số trong `diem.json`, đặt theo thứ tự nặng nhẹ sách nêu.
- Vận hạn chia ba lớp: cung đại vận, tứ hóa đại vận, năm.

Độ khớp là khớp với lời khen chê của sách (câu để riêng: đúng chiều 88%), không phải với đời thật. Chưa có nghiên cứu nào cho thấy tử vi đoán đúng hơn ngẫu nhiên.
