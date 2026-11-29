## Bằng chứng (cho người không đọc code)

- Điều kiện đúng đã chốt với Huy (từ brief):
- Loại: bug-fix | feature | perf | refactor | docs | ci | investigation
- Bằng chứng: URL/artifact path/ảnh + lệnh và exit code. Self-report không đủ.
- Repro trước: (chỉ bug-fix) lệnh và kết quả fail
- Sau: (chỉ bug-fix) cùng lệnh và kết quả pass
- Số đo: (chỉ perf) trước → sau, cùng harness
- Pin: (chỉ refactor) hành vi được giữ nguyên
- Trước/Sau: (chỉ khi đổi tương tác) ảnh trước và sau

## Tương tác

- [ ] PR này đổi màn hình hoặc hành vi người dùng → đã có ảnh trước/sau, và thêm nhãn `ui-reviewed` sau khi Huy xem.
- [ ] PR này không đổi tương tác.
