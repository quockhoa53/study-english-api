# Kế hoạch triển khai - Trang quản lý học tập và ôn thi tiếng Anh (Study English)

Trang web quản lý học tập và ôn thi tiếng Anh giúp người dùng lập kế hoạch (như lộ trình 30 ngày trong [DOC.md](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/DOC.md)), theo dõi tiến độ công việc theo ngày/giờ, quản lý nhắc nhở học tập và ghi nhớ từ vựng thông minh (hệ thống flashcard lặp lại ngắt quãng - Spaced Repetition kèm hình ảnh và ngữ cảnh).

---

## User Review Required

> [!IMPORTANT]
> **Database Credentials Configuration:**
> Dự án sẽ sử dụng tệp `.env` để cấu hình thông tin kết nối PostgreSQL cục bộ của bạn. Hãy đảm bảo PostgreSQL đang chạy trên máy của bạn và cập nhật thông tin trong `.env` phù hợp.
> Chúng tôi sẽ tạo sẵn tệp `.env.example` với cấu hình mặc định:
> `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/study_english`

> [!TIP]
> **Tự động hóa lấy Kế hoạch từ [DOC.md](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/DOC.md):**
> Khi ứng dụng khởi chạy lần đầu, hệ thống sẽ tự động quét nội dung tệp [DOC.md](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/DOC.md) để phân tích cú pháp (parse) và gieo mầm (seed) toàn bộ lộ trình 30 ngày vào cơ sở dữ liệu. Bạn sẽ thấy kế hoạch TOEIC 30 ngày xuất hiện ngay trên giao diện mà không cần nhập thủ công.

---

## Cấu trúc Cơ sở dữ liệu (PostgreSQL)

Chúng ta sẽ thiết kế các bảng dữ liệu chuẩn hóa phục vụ các tính năng:
1. **`plans` (Kế hoạch lớn):** Quản lý các kế hoạch như Luyện thi TOEIC 30 ngày, Luyện nói,...
2. **`tasks` (Tác vụ chi tiết):** Các ngày học, chủ điểm ngữ pháp, thời gian cố định (ví dụ: 21:00 - 22:00 học Part 5).
3. **`vocabularies` (Từ vựng thông minh):** Lưu từ, loại từ, nghĩa, hình ảnh minh họa, câu ngữ cảnh, word family, và trạng thái học tập (Spaced Repetition: next review date, box level, ease factor).
4. **`reminders` (Nhắc nhở):** Cài đặt thời gian nhắc nhở học tập hàng ngày.

```mermaid
erDiagram
    PLANS ||--o{ TASKS : "contains"
    PLANS {
        uuid id PK
        string title
        string description
        string target
        date start_date
        string status "pending | active | completed"
        timestamp created_at
    }
    TASKS {
        uuid id PK
        uuid plan_id FK
        string title
        string description
        string time_slot "e.g., 21:00-22:00"
        integer day_number "e.g., 1 to 30"
        integer week_number "e.g., 1 to 5"
        date scheduled_date
        string status "pending | in_progress | completed"
        integer order_index
        timestamp created_at
    }
    VOCABULARIES {
        uuid id PK
        string word
        string part_of_speech
        string meaning
        string context_sentence
        string context_meaning
        string illustration_url
        jsonb word_family
        string notes
        integer srs_level "1 to 5"
        timestamp next_review_at
        string status "learning | mastered"
        timestamp created_at
    }
    REMINDERS {
        uuid id PK
        string title
        time reminder_time
        string days_of_week "e.g., '1,2,3,4,5,6,7'"
        boolean is_active
        timestamp created_at
    }
```

---

## Proposed Changes

Chúng ta sẽ xây dựng cấu trúc thư mục sạch sẽ (Modular Layered Architecture) cho FastAPI:

```
STUDY_ENLISH/
├── app/
│   ├── __init__.py
│   ├── config.py           # Đọc biến môi trường từ .env
│   ├── database.py         # Kết nối SQLAlchemy Session
│   ├── main.py             # Điểm khởi chạy FastAPI, route tĩnh
│   ├── models/             # Định nghĩa SQLAlchemy Models
│   │   ├── __init__.py
│   │   ├── plan.py
│   │   ├── vocab.py
│   │   └── reminder.py
│   ├── schemas/            # Định nghĩa Pydantic Models (validation)
│   │   ├── __init__.py
│   │   ├── plan.py
│   │   ├── vocab.py
│   │   └── reminder.py
│   ├── crud/               # Các hàm truy vấn cơ sở dữ liệu
│   │   ├── __init__.py
│   │   ├── plan.py
│   │   ├── vocab.py
│   │   └── reminder.py
│   ├── api/                # API Endpoints chia nhóm rõ ràng
│   │   ├── __init__.py
│   │   ├── plans.py
│   │   ├── vocab.py
│   │   └── reminders.py
│   └── utils/              # Các công cụ hỗ trợ
│       ├── __init__.py
│       └── parser.py       # Phân tích cú pháp tệp DOC.md
├── static/                 # Giao diện Frontend (Single Page App)
│   ├── index.html          # Khung trang HTML5 ngữ nghĩa
│   ├── css/
│   │   └── style.css       # CSS thiết kế hiện đại, Glassmorphism, Dark mode
│   └── js/
│       └── app.js          # Logic tương tác, Gọi API, Web Notifications API
├── .env.example            # Bản mẫu cấu hình môi trường
├── requirements.txt        # Danh sách thư viện Python cần thiết
└── run.py                  # Script chạy nhanh ứng dụng
```

---

### Backend Components

#### [NEW] [config.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/config.py)
Cấu hình Settings bằng `pydantic-settings` để nạp các tham số cơ sở dữ liệu và cổng chạy từ `.env`.

#### [NEW] [database.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/database.py)
Khởi tạo SQLAlchemy `engine` và `SessionLocal` quản lý vòng đời kết nối PostgreSQL.

#### [NEW] Models (`app/models/`)
- [plan.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/models/plan.py): Định nghĩa bảng `plans` và `tasks` với các trường cần thiết.
- [vocab.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/models/vocab.py): Định nghĩa bảng `vocabularies` lưu trữ từ vựng, hỗ trợ các thuộc tính SRS để tính toán lịch ôn tập.
- [reminder.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/models/reminder.py): Định nghĩa bảng `reminders`.

#### [NEW] Schemas (`app/schemas/`)
Tương ứng với mỗi model, định nghĩa các Pydantic schema cho Request và Response đầu vào/đầu ra của API.

#### [NEW] CRUD Operations (`app/crud/`)
Tách biệt hoàn toàn phần xử lý SQL Database:
- [plan.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/crud/plan.py): Quản lý truy vấn, thêm, sửa, cập nhật trạng thái nhiệm vụ.
- [vocab.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/crud/vocab.py): Quản lý từ vựng, tính toán lịch lặp lại ngắt quãng (SRS) khi người dùng trả lời đúng/sai.
- [reminder.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/crud/reminder.py): Thêm/sửa nhắc nhở.

#### [NEW] API Routers (`app/api/`)
- [plans.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/api/plans.py): Các API endpoint liên quan đến kế hoạch lớn, tác vụ nhỏ theo ngày.
- [vocab.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/api/vocab.py): Các API cho phép lấy danh sách từ, thêm từ mới, cập nhật kết quả học và chạy bộ lọc SRS.
- [reminders.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/api/reminders.py): API cho cấu hình nhắc nhở.

#### [NEW] [parser.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/utils/parser.py)
Đọc file [DOC.md](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/DOC.md) và phân tích các phần:
- Nhận diện các Tuần và Ngày học.
- Đọc nội dung bài học và cấu trúc ngữ pháp từng ngày.
- Tạo kế hoạch học tập TOEIC 30 ngày mẫu chuẩn hóa từ tài liệu.

#### [NEW] [main.py](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/app/main.py)
Ghép nối các API router, thiết lập CORS, mount thư mục static và tự động tạo bảng cơ sở dữ liệu khi khởi chạy cùng với việc import dữ liệu mẫu từ [DOC.md](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/DOC.md).

---

### Frontend Components

#### [NEW] [index.html](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/static/index.html)
Thiết kế trang web dạng SPA (Single Page Application) sử dụng HTML5 ngữ nghĩa. Bao gồm các thẻ meta cho SEO, thanh điều hướng sang trọng và 4 thẻ View chính:
1. **Dashboard (Bảng điều khiển):** Thống kê tiến độ chung, từ vựng đã thuộc, nhiệm vụ hôm nay và lịch học cố định tối nay.
2. **Study Planner (Kế hoạch học tập):** Hiển thị danh sách các tuần, từng ngày trong tuần của lộ trình 30 ngày, cho phép người dùng click vào từng ngày để xem chi tiết các bước học và đánh dấu hoàn thành tác vụ.
3. **Vocabulary Smart Learning (Học từ vựng thông minh):**
   - **Tất cả từ vựng:** Hiển thị dưới dạng thẻ từ (Grid) có phát âm (Web Speech API), nghĩa, hình ảnh (tự động tải ảnh chất lượng từ Unsplash theo từ khóa), và cụm từ liên quan (Word Family).
   - **Chế độ học (Quiz):** Hiển thị thẻ từ vựng với từ tiếng Anh, hình ảnh và câu ngữ cảnh gợi ý (có ẩn từ khóa), người dùng điền nghĩa tiếng Việt. Hệ thống tự động chấm điểm và cho phép người dùng chọn tự đánh giá ("Đã nhớ" / "Chưa nhớ") để cập nhật lịch học SRS.
4. **Settings & Reminders (Cài đặt & Nhắc nhở):** Quản lý thông tin kết nối và thời gian thông báo học tập. Sử dụng Browser Notifications API để hiển thị thông báo nhắc nhở đẩy (Push Notifications) trên màn hình máy tính kèm âm thanh dễ chịu.

#### [NEW] [style.css](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/static/css/style.css)
CSS thuần cao cấp mang tính thẩm mỹ cao:
- Sử dụng Google Fonts (Outfit, Inter) cho chữ sắc nét.
- Màu sắc chủ đạo: Dark-indigo space theme (Màu tím/xanh đậm huyền bí kết hợp các dải neon tím, hồng và lục lam phản quang).
- Thiết kế Glassmorphism (Kính mờ) với hiệu ứng `backdrop-filter: blur(10px)` và đường viền siêu mỏng phản chiếu ánh sáng.
- Bố cục lưới linh hoạt (CSS Grid và Flexbox) tương thích hoàn hảo trên máy tính và thiết bị di động.
- Micro-animations mượt mà khi hover vào các thẻ học, các nút bấm, hoặc khi hoàn thành nhiệm vụ (hiệu ứng confetti bằng CSS/JS).

#### [NEW] [app.js](file:///d:/KHOA_VIDE_CODE/MY_CODE/STUDY_ENLISH/static/js/app.js)
Logic vận hành Frontend SPA:
- Quản lý định tuyến nội bộ (tab switching).
- Gọi các API Backend để hiển thị danh sách kế hoạch, từ vựng, cập nhật trạng thái nhiệm vụ.
- Logic kiểm tra câu trả lời từ vựng, chuyển đổi thẻ từ, phát âm từ vựng.
- Kiểm tra quyền và gửi thông báo nhắc nhở thông qua Browser Notification API khi đến giờ học cài đặt.

---

## Verification Plan

### Automated Tests
- Tạo script test nhanh kết nối PostgreSQL và lưu trữ thử dữ liệu.
- Chạy kiểm tra cú pháp Python (Linting) để đảm bảo không lỗi cú pháp.

### Manual Verification
1. **Khởi chạy ứng dụng:** Run command `python run.py`.
2. **Kết nối DB:** Kiểm tra xem bảng cơ sở dữ liệu được tạo thành công trong PostgreSQL local.
3. **Kiểm tra Seed dữ liệu:** Xác thực kế hoạch 30 ngày từ `DOC.md` đã được nạp tự động vào DB và hiển thị mượt mà trên giao diện Planner.
4. **Trải nghiệm Học từ vựng:** Thêm từ mới, kiểm tra hiển thị ảnh minh họa và câu ngữ cảnh, chơi thử Quiz điền nghĩa từ vựng và xem lịch SRS cập nhật.
5. **Nhắc nhở học tập:** Đặt thử nhắc nhở sau 1 phút, kiểm tra thông báo đẩy của trình duyệt hoạt động chuẩn xác.
