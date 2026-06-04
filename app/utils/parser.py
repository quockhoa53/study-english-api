import re
import os
from datetime import datetime, timedelta

def parse_doc_md(file_path="DOC.md"):
    """
    Parses the DOC.md file in the workspace to extract the 30-day TOEIC study plan,
    weekly goals, schedules, and vocabulary seeds.
    """
    if not os.path.exists(file_path):
        # Try parent folder just in case
        if os.path.exists("../DOC.md"):
            file_path = "../DOC.md"
        else:
            return None
        
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()

    # Default plan metadata
    plan_meta = {
        "title": "Kế hoạch luyện thi TOEIC 30 ngày thực chiến",
        "description": "Kế hoạch tự học TOEIC 30 ngày lấy Part 5 làm trung tâm, ôn ngữ pháp nền và kéo điểm Reading từ 185 lên 205-220.",
        "target": "Listening 245-255, Reading 205-220 (Tổng: 450-475)",
        "start_date": datetime.now().date()
    }

    # Extract general schedule
    schedule_text = ""
    schedule_match = re.search(r'#\s+LỊCH HỌC CỐ ĐỊNH MỖI TỐI.*?(?=# TUẦN|$)', content, re.DOTALL)
    if schedule_match:
        schedule_text = schedule_match.group(0).strip()
    else:
        schedule_text = (
            "### Lịch Học Cố Định Mỗi Tối (21:00–24:00):\n"
            "* **21:00–22:00:** Part 5 (Trọng tâm số 1 - 30 câu + Chữa bài)\n"
            "* **22:00–22:45:** Reading (Part 6/7 luân phiên)\n"
            "* **22:45–23:00:** Nghỉ 15 phút\n"
            "* **23:00–24:00:** Listening (Part 2/3/4 luân phiên)"
        )

    tasks = []
    
    # Split contents into week blocks
    week_blocks = re.split(r'#\s+(TUẦN\s+[^#\n]+)', content)
    
    # Map week contents
    weeks_data = {}
    for i in range(1, len(week_blocks), 2):
        header = week_blocks[i]
        body = week_blocks[i+1] if i+1 < len(week_blocks) else ""
        
        week_num_match = re.search(r'TUẦN\s+(\d+|CUỐI)', header, re.IGNORECASE)
        if week_num_match:
            week_str = week_num_match.group(1)
            week_num = 5 if week_str.upper() == "CUỐI" else int(week_str)
        else:
            week_num = 1
        weeks_data[week_num] = (header, body)

    # --- PROCESS WEEK 1 (Days 1 to 7) ---
    if 1 in weeks_data:
        header, body = weeks_data[1]
        day_blocks = re.split(r'###\s+Ngày\s+(\d+)', body)
        current_focus = day_blocks[0].strip()
        for idx in range(1, len(day_blocks), 2):
            day_num = int(day_blocks[idx])
            day_content = day_blocks[idx+1].strip()
            
            desc = ""
            if current_focus:
                desc += f"{current_focus}\n\n---\n\n"
            desc += f"### Chi Tiết Bài Học Hôm Ngữ Pháp:\n{day_content}\n\n---\n\n{schedule_text}"
            
            tasks.append({
                "title": f"Tuần 1 - Ngày {day_num}",
                "description": desc,
                "time_slot": "21:00 - 24:00",
                "day_number": day_num,
                "week_number": 1,
                "scheduled_date": plan_meta["start_date"] + timedelta(days=day_num - 1),
                "status": "pending",
                "order_index": len(tasks)
            })

    # --- PROCESS WEEK 2 (Days 8 to 14) ---
    if 2 in weeks_data:
        header, body = weeks_data[2]
        goals_match = re.search(r'##\s+Mục tiêu\s*(.*?)(?=###|$)', body, re.DOTALL)
        goals_text = goals_match.group(1).strip() if goals_match else "Tăng tốc Part 5"
        
        topics_match = re.search(r'###\s+Chủ điểm\s*(.*?)(?=###|$)', body, re.DOTALL)
        topics = []
        if topics_match:
            topics = re.findall(r'\*\s+([^\n]+)', topics_match.group(1))
            
        default_topics = [
            "Conjunction (Liên từ)",
            "Preposition (Giới từ)",
            "Gerund (Danh động từ)",
            "Infinitive (Động từ nguyên mẫu)",
            "Comparative (So sánh hơn)",
            "Superlative (So sánh nhất)"
        ]
        if not topics:
            topics = default_topics

        # Days 8 to 13: Grammar topics
        for idx, topic in enumerate(topics[:6]):
            day_num = 8 + idx
            desc = (
                f"**Mục tiêu tuần:** {goals_text}\n\n"
                f"### Chi Tiết Bài Học Hôm Nay:\n"
                f"Ngữ pháp trọng tâm: **{topic}**\n"
                f"- Hệ thống lại lý thuyết chủ điểm này.\n"
                f"- Làm bài tập áp dụng Part 5 liên quan và ghi lỗi sai vào sổ tay.\n\n"
                f"---\n\n{schedule_text}"
            )
            tasks.append({
                "title": f"Tuần 2 - Ngày {day_num} ({topic})",
                "description": desc,
                "time_slot": "21:00 - 24:00",
                "day_number": day_num,
                "week_number": 2,
                "scheduled_date": plan_meta["start_date"] + timedelta(days=day_num - 1),
                "status": "pending",
                "order_index": len(tasks)
            })
            
        # Day 14: Sunday Listening Test
        sunday_match = re.search(r'###\s+Chủ nhật\s*(.*?)$', body, re.DOTALL)
        sunday_content = sunday_match.group(1).strip() if sunday_match else "Listening Test\n100 câu"
        desc = (
            f"**Mục tiêu tuần:** {goals_text}\n\n"
            f"### Chi Tiết Bài Học Hôm Nay:\n{sunday_content}\n\n"
            f"---\n\n{schedule_text}"
        )
        tasks.append({
            "title": "Tuần 2 - Ngày 14 (Chủ Nhật - Listening Test)",
            "description": desc,
            "time_slot": "21:00 - 24:00",
            "day_number": 14,
            "week_number": 2,
            "scheduled_date": plan_meta["start_date"] + timedelta(days=13),
            "status": "pending",
            "order_index": len(tasks)
        })

    # --- PROCESS WEEK 3 (Days 15 to 21) ---
    if 3 in weeks_data:
        header, body = weeks_data[3]
        goals_match = re.search(r'##\s+Mục tiêu\s*(.*?)(?=###|$)', body, re.DOTALL)
        goals_text = goals_match.group(1).strip() if goals_match else "Ghép kỹ năng"
        
        day_headers = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"]
        for idx, day_name in enumerate(day_headers):
            day_num = 15 + idx
            day_pattern = r'###\s+' + re.escape(day_name) + r'\s*(.*?)(?=###|$)'
            day_match = re.search(day_pattern, body, re.DOTALL)
            day_content = day_match.group(1).strip() if day_match else "Luyện đề theo lịch học"
            
            desc = (
                f"**Mục tiêu tuần:** {goals_text}\n\n"
                f"### Chi Tiết Bài Học Hôm Nay:\n"
                f"Luyện tập: **{day_content}**\n\n"
                f"---\n\n{schedule_text}"
            )
            tasks.append({
                "title": f"Tuần 3 - Ngày {day_num} ({day_name})",
                "description": desc,
                "time_slot": "21:00 - 24:00",
                "day_number": day_num,
                "week_number": 3,
                "scheduled_date": plan_meta["start_date"] + timedelta(days=day_num - 1),
                "status": "pending",
                "order_index": len(tasks)
            })

    # --- PROCESS WEEK 4 (Days 22 to 28) ---
    if 4 in weeks_data:
        header, body = weeks_data[4]
        goals_match = re.search(r'##\s+Mục tiêu\s*(.*?)(?=###|$)', body, re.DOTALL)
        goals_text = goals_match.group(1).strip() if goals_match else "Thi thử liên tục"
        
        date_blocks = re.split(r'###\s+(\d{2}/\d{2})', body)
        day_idx = 0
        for idx in range(1, len(date_blocks), 2):
            date_str = date_blocks[idx]
            day_content = date_blocks[idx+1].strip()
            day_num = 22 + day_idx
            day_idx += 1
            
            desc = (
                f"**Mục tiêu tuần:** {goals_text}\n\n"
                f"### Chi Tiết Học (Ngày {date_str}):\n{day_content}\n\n"
                f"---\n\n{schedule_text}"
            )
            tasks.append({
                "title": f"Tuần 4 - Ngày {day_num} ({date_str})",
                "description": desc,
                "time_slot": "21:00 - 24:00",
                "day_number": day_num,
                "week_number": 4,
                "scheduled_date": plan_meta["start_date"] + timedelta(days=day_num - 1),
                "status": "pending",
                "order_index": len(tasks)
            })

    # --- PROCESS WEEK 5 (Days 29 to 34) ---
    if 5 in weeks_data:
        header, body = weeks_data[5]
        date_blocks = re.split(r'##\s+(\d{2}/\d{2})', body)
        
        day_idx = 0
        for idx in range(1, len(date_blocks), 2):
            date_str = date_blocks[idx]
            day_content = date_blocks[idx+1].strip()
            day_num = 29 + day_idx
            day_idx += 1
            
            desc = (
                f"### Chi Tiết Học (Ngày {date_str}):\n{day_content}\n\n"
                f"---\n\n{schedule_text}"
            )
            tasks.append({
                "title": f"Tuần 5 - Ngày {day_num} ({date_str})",
                "description": desc,
                "time_slot": "21:00 - 24:00",
                "day_number": day_num,
                "week_number": 5,
                "scheduled_date": plan_meta["start_date"] + timedelta(days=day_num - 1),
                "status": "pending",
                "order_index": len(tasks)
            })
            
        # Add the official Exam Day 34 (05/07)
        exam_day_num = 29 + day_idx
        exam_desc = (
            f"### 🎉 HÔM NAY LÀ NGÀY THI CHÍNH THỨC! 🎉\n\n"
            f"**Mục tiêu điểm số:**\n"
            f"- Listening: **245 - 255**\n"
            f"- Reading: **205 - 220**\n"
            f"- Tổng điểm kỳ vọng: **450 - 475**\n\n"
            f"Chúc bạn tự tin làm bài thật tập trung, bình tĩnh và đạt kết quả xuất sắc nhất!"
        )
        tasks.append({
            "title": "Tuần 5 - Ngày 34 (Thi Chính Thức 05/07)",
            "description": exam_desc,
            "time_slot": "08:00 - 11:30",
            "day_number": exam_day_num,
            "week_number": 5,
            "scheduled_date": plan_meta["start_date"] + timedelta(days=exam_day_num - 1),
            "status": "pending",
            "order_index": len(tasks)
        })

    vocab_seeds = []

    return {
        "plan": plan_meta,
        "tasks": tasks,
        "vocab": vocab_seeds
    }
