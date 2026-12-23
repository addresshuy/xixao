/**
 * Sổ tay nhà nông: bài viết cách trồng, bón phân, thu hoạch cho 7 loại cây trong crops.ts,
 * cộng vài bài chung (đất phèn, mặn, phân bón, thuốc, thiên địch, lịch vụ).
 * Sâu bệnh nằm riêng ở pests.ts.
 *
 * Viết ngắn, câu đơn, cho người 30–50 tuổi đọc trên điện thoại. Số liệu là mức tham khảo phổ biến ở ĐBSCL,
 * tính trên 1 công (1.000 m²); tuỳ giống, đất, vùng. Thuốc chỉ nêu HOẠT CHẤT, không nêu tên thương mại.
 * Cần cán bộ khuyến nông đọc lại trước khi pilot.
 */
import { norm } from "./pests";

export type WikiTopic = "trong" | "phan" | "thu" | "chung";

export const TOPIC_LABEL: Record<WikiTopic, { icon: string; label: string }> = {
  trong: { icon: "🌱", label: "Trồng và chăm sóc" },
  phan: { icon: "🧺", label: "Bón phân" },
  thu: { icon: "🌾", label: "Thu hoạch, bảo quản" },
  chung: { icon: "📖", label: "Kiến thức chung" },
};

export type WikiSection = {
  icon: string;
  title: string;
  items: string[];
  /** Nền màu: xanh = nên làm, vàng = chú ý, đỏ = nguy hiểm. */
  tone?: "green" | "amber" | "red";
};

export type Article = {
  slug: string;
  /** Loại cây (value trong crops.ts); bài chung thì bỏ trống. */
  crop?: string;
  topic: WikiTopic;
  icon: string;
  title: string;
  /** Một câu nói bài này giúp gì. */
  summary: string;
  /** Từ người dân hay gõ khi tìm. */
  aka?: string[];
  sections: WikiSection[];
  /** Bài liên quan (slug). */
  related?: string[];
};

export const ARTICLES: Article[] = [
  // ───────── Lúa ─────────
  {
    slug: "lua-trong",
    crop: "lua",
    topic: "trong",
    icon: "🌱",
    title: "Trồng lúa: làm đất, sạ, giữ nước",
    summary: "Các bước từ làm đất tới lúc lúa trổ, sạ thưa để ít sâu bệnh.",
    aka: ["sạ lúa", "cấy lúa", "làm đất", "giống lúa", "1 phải 5 giảm", "ướt khô xen kẽ"],
    sections: [
      {
        icon: "🚜",
        title: "Làm đất",
        items: [
          "Dọn sạch rơm rạ, cỏ bờ để bớt mầm bệnh và chỗ ở của rầy, chuột",
          "Cày, trục cho mặt ruộng thật bằng, nước rút đều",
          "Làm mương nhỏ quanh ruộng cho dễ thoát nước và gom ốc",
        ],
      },
      {
        icon: "🌾",
        title: "Giống và sạ",
        items: [
          "Dùng giống xác nhận, giống được xã khuyến cáo cho vụ này",
          "Sạ thưa: khoảng 8–10 ký giống mỗi công là đủ (sạ hàng hoặc sạ cụm còn ít hơn)",
          "Ngâm 24 giờ, ủ 24–36 giờ, mầm vừa nhú thì sạ",
          "Sạ đồng loạt theo lịch xuống giống của xã để né rầy",
        ],
        tone: "green",
      },
      {
        icon: "💧",
        title: "Giữ nước",
        items: [
          "Mới sạ: để ruộng ráo, chỉ giữ ẩm mặt đất 5–7 ngày",
          "Lúa đẻ nhánh: cho nước vào xăm xắp 3–5 phân",
          "Có thể để ruộng khô xen kẽ: nước rút xuống dưới mặt đất khoảng 15 phân thì bơm vào lại. Đỡ tiền bơm, lúa cứng cây",
          "Lúc làm đòng và trổ bông: luôn giữ nước, không để ruộng khô",
          "Trước gặt 7–10 ngày: rút cạn nước cho ruộng khô, máy gặt dễ chạy",
        ],
      },
      {
        icon: "👀",
        title: "Thăm đồng",
        items: [
          "Mỗi tuần đi thăm đồng ít nhất 1 lần, vạch gốc lúa xem rầy",
          "40 ngày đầu hạn chế phun thuốc trừ sâu để giữ thiên địch",
          "Thấy lạ thì chụp ảnh hỏi trong app hoặc hỏi cán bộ khuyến nông",
        ],
      },
    ],
    related: ["lua-phan", "lich-mua-vu", "thien-dich"],
  },
  {
    slug: "lua-phan",
    crop: "lua",
    topic: "phan",
    icon: "🧺",
    title: "Bón phân cho lúa",
    summary: "Bón mấy đợt, lúc nào, bao nhiêu; nhìn màu lá biết thiếu dư đạm.",
    aka: ["phân lúa", "bón đón đòng", "urê", "DAP", "kali", "bảng so màu lá"],
    sections: [
      {
        icon: "📅",
        title: "Các đợt bón (tham khảo cho 1 công)",
        items: [
          "Đợt 1 (7–10 ngày sau sạ): urê 2–3 ký + DAP 4–5 ký",
          "Đợt 2 (18–22 ngày): urê 4–5 ký + DAP 3–4 ký + kali 2–3 ký",
          "Đợt 3, đón đòng (40–45 ngày): urê 2–3 ký + kali 3–4 ký",
          "Cả vụ khoảng: urê 8–11 ký, DAP 7–9 ký, kali 5–7 ký. Đất tốt, vụ Đông Xuân bón ít đạm hơn; đất phèn cần thêm lân",
        ],
        tone: "green",
      },
      {
        icon: "🍃",
        title: "Nhìn lá biết thiếu hay dư đạm",
        items: [
          "Lá xanh vàng, lúa đẻ nhánh ít: thiếu đạm, bổ sung thêm chút urê",
          "Lá xanh đậm, mềm, rủ xuống: dư đạm. Ngưng bón urê, dễ bị rầy và đạo ôn",
          "Có thể xin bảng so màu lá ở trạm khuyến nông để so cho chắc",
        ],
      },
      {
        icon: "⚠️",
        title: "Chú ý",
        items: [
          "Bón khi ruộng có nước xăm xắp, giữ nước vài ngày cho phân thấm",
          "Không bón urê lúc trời sắp mưa to hoặc sau mưa giông (dễ cháy bìa lá)",
          "Đang có đạo ôn thì ngưng bón đạm",
          "Không bón đạm sau khi lúa trổ",
        ],
        tone: "amber",
      },
    ],
    related: ["phan-bon-co-ban", "dat-phen", "lua-trong"],
  },
  {
    slug: "lua-thu",
    crop: "lua",
    topic: "thu",
    icon: "🌾",
    title: "Gặt lúa, phơi sấy, trữ lúa",
    summary: "Gặt đúng lúc để ít hao hụt, phơi sấy đúng độ khô để giữ giá.",
    aka: ["gặt lúa", "máy gặt", "phơi lúa", "sấy lúa", "bán lúa tươi"],
    sections: [
      {
        icon: "📅",
        title: "Khi nào gặt",
        items: [
          "Khoảng 25–30 ngày sau khi lúa trổ đều",
          "85–90% hạt trên bông đã chín vàng, hạt ở cuối bông còn hơi xanh",
          "Gặt sớm quá: hạt non, gạo bể. Gặt trễ: lúa rụng, đổ ngã",
        ],
        tone: "green",
      },
      {
        icon: "🚜",
        title: "Lúc gặt",
        items: [
          "Rút nước trước 7–10 ngày để máy gặt chạy được",
          "Hẹn máy gặt sớm vì mùa gặt máy rất kẹt. Đăng tin thuê máy gặt trong app",
          "Lúa đổ ngã nên gặt trước để khỏi nảy mầm",
        ],
      },
      {
        icon: "☀️",
        title: "Phơi sấy, trữ",
        items: [
          "Phơi hoặc sấy ngay trong ngày, không để lúa ướt ủ đống qua đêm (lúa bị vàng, mất giá)",
          "Phơi tới khi cắn hạt nghe giòn, khoảng 2–3 nắng tốt",
          "Trữ lúa trong bao, kê cao khỏi nền, nơi khô thoáng, xa phân và thuốc",
        ],
      },
      {
        icon: "💰",
        title: "Bán lúa",
        items: [
          "Hỏi giá vài thương lái, hỏi hàng xóm trước khi chốt",
          "Bán lúa tươi tại ruộng thì đỡ công phơi, nhưng giá thấp hơn lúa khô",
          "Ghi lại số ký và tiền bán vào mục Thu của thửa ruộng để biết lời lỗ",
        ],
      },
    ],
    related: ["lua-trong"],
  },

  // ───────── Rau muống ─────────
  {
    slug: "rau-muong-trong",
    crop: "rau_muong",
    topic: "trong",
    icon: "🌱",
    title: "Trồng rau muống",
    summary: "Lên liếp, gieo hạt, tưới nước để rau ra đọt đều, cắt được nhiều lứa.",
    aka: ["rau muống hạt", "gieo rau muống", "liếp rau"],
    sections: [
      {
        icon: "🛠️",
        title: "Làm đất",
        items: [
          "Lên liếp rộng 1–1,2 mét, cao 20–25 phân, có rãnh thoát nước",
          "Rải vôi bột lúc làm đất nếu đất chua, phèn",
          "Trộn phân chuồng hoai hoặc phân hữu cơ vào đất trước khi gieo",
        ],
      },
      {
        icon: "🌱",
        title: "Gieo hạt",
        items: [
          "Ngâm hạt nước ấm 6–8 tiếng cho mau nảy mầm",
          "Gieo theo hàng hoặc rải đều, lượng hạt theo hướng dẫn trên bao",
          "Phủ lớp đất mỏng hoặc rơm mục lên trên, tưới ẩm",
        ],
        tone: "green",
      },
      {
        icon: "💧",
        title: "Chăm sóc",
        items: [
          "Tưới mỗi ngày sáng sớm hoặc chiều mát, rau muống cần nhiều nước",
          "Mùa mưa phải khơi rãnh cho khỏi úng",
          "Nhổ cỏ lúc cây còn nhỏ",
        ],
      },
    ],
    related: ["rau-muong-phan", "phan-huu-co"],
  },
  {
    slug: "rau-muong-phan",
    crop: "rau_muong",
    topic: "phan",
    icon: "🧺",
    title: "Bón phân cho rau muống",
    summary: "Bón ít mà nhiều lần, ngưng phân đạm trước khi cắt để rau sạch.",
    aka: ["phân rau muống", "tưới phân"],
    sections: [
      {
        icon: "📅",
        title: "Cách bón",
        items: [
          "Bón lót: phân hữu cơ hoai, có thể thêm chút lân lúc làm đất",
          "Sau gieo 7 ngày và 15 ngày: pha urê loãng vào nước tưới (khoảng 1 muỗng canh cho 1 thùng tưới 10 lít)",
          "Sau mỗi lần cắt: tưới phân loãng để rau ra đọt mới",
        ],
        tone: "green",
      },
      {
        icon: "⚠️",
        title: "Chú ý",
        items: [
          "Ngưng bón phân đạm trước khi cắt ít nhất 7–10 ngày (rau tồn đạm không tốt cho người ăn)",
          "Pha phân thật loãng, tưới xong tưới thêm nước lã cho khỏi cháy lá",
        ],
        tone: "amber",
      },
    ],
    related: ["phan-bon-co-ban", "rau-muong-thu"],
  },
  {
    slug: "rau-muong-thu",
    crop: "rau_muong",
    topic: "thu",
    icon: "✂️",
    title: "Cắt rau muống, giữ rau tươi",
    summary: "Cắt đúng cách để gốc ra đọt lại, rau bán còn tươi.",
    aka: ["cắt rau", "thu rau muống"],
    sections: [
      {
        icon: "✂️",
        title: "Cách cắt",
        items: [
          "Lứa đầu: 25–30 ngày sau gieo",
          "Cắt chừa gốc 3–5 phân để rau ra đọt lại, cắt được nhiều lứa",
          "Cắt lúc sáng sớm khi trời mát",
        ],
        tone: "green",
      },
      {
        icon: "🧺",
        title: "Giữ rau tươi",
        items: [
          "Để rau chỗ râm mát, không phơi nắng",
          "Bó thành bó vừa tay, rảy chút nước sạch",
          "Nếu có phun thuốc: phải ngưng thuốc đủ ngày ghi trên nhãn mới được cắt",
        ],
      },
    ],
    related: ["thuoc-an-toan"],
  },

  // ───────── Cải ─────────
  {
    slug: "cai-trong",
    crop: "cai",
    topic: "trong",
    icon: "🌱",
    title: "Trồng cải xanh, cải ngọt",
    summary: "Gieo, tỉa, che mưa nắng để cải lên đều, ít sâu.",
    aka: ["cải xanh", "cải ngọt", "gieo cải", "lưới che"],
    sections: [
      {
        icon: "🛠️",
        title: "Làm đất",
        items: [
          "Lên liếp cao 20–25 phân, rộng 1–1,2 mét, đất tơi xốp",
          "Bón lót phân hữu cơ hoai và chút vôi nếu đất chua",
        ],
      },
      {
        icon: "🌱",
        title: "Gieo và tỉa",
        items: [
          "Trộn hạt với cát hoặc tro cho dễ rải đều",
          "Gieo xong phủ rơm mỏng, tưới ẩm",
          "Sau 7–10 ngày tỉa bớt cây yếu, cây mọc dày, cây cách cây khoảng 1 gang tay nhỏ",
        ],
        tone: "green",
      },
      {
        icon: "☔",
        title: "Chăm sóc",
        items: [
          "Tưới sáng và chiều, đừng để đất khô nứt",
          "Mùa mưa: che lưới hoặc nilon trên cao cho mưa khỏi dập lá",
          "Luân canh: không trồng cải liên tục nhiều vụ trên một liếp để bớt sâu tơ, bệnh thối",
          "Có thể trồng xen hành, ngò để xua bớt sâu",
        ],
      },
    ],
    related: ["cai-phan", "thien-dich"],
  },
  {
    slug: "cai-phan",
    crop: "cai",
    topic: "phan",
    icon: "🧺",
    title: "Bón phân cho cải",
    summary: "Bón lót hữu cơ, tưới phân loãng 2 lần, ngưng đạm trước khi thu.",
    aka: ["phân cải"],
    sections: [
      {
        icon: "📅",
        title: "Cách bón",
        items: [
          "Bón lót: phân hữu cơ hoai trộn đều vào liếp",
          "Sau tỉa (8–10 ngày) và lần 2 (15–18 ngày): pha urê hoặc phân NPK loãng tưới gốc",
          "Lá vàng, cây còi: kiểm tra đất có úng không trước khi bón thêm",
        ],
        tone: "green",
      },
      {
        icon: "⚠️",
        title: "Chú ý",
        items: [
          "Ngưng bón đạm trước khi thu 7–10 ngày",
          "Không tưới phân lúc trưa nắng gắt",
        ],
        tone: "amber",
      },
    ],
    related: ["phan-bon-co-ban", "phan-huu-co"],
  },
  {
    slug: "cai-thu",
    crop: "cai",
    topic: "thu",
    icon: "🧺",
    title: "Thu hoạch cải",
    summary: "Nhổ cải đúng tuổi, giữ cải khỏi héo khi chở đi bán.",
    aka: ["nhổ cải", "thu cải"],
    sections: [
      {
        icon: "📅",
        title: "Khi nào thu",
        items: [
          "Cải ngọt khoảng 30–35 ngày, cải xanh 35–40 ngày sau gieo",
          "Để lâu quá cải trổ ngồng, xơ, mất giá",
          "Phải đủ thời gian cách ly của thuốc đã phun (xem nhãn)",
        ],
        tone: "green",
      },
      {
        icon: "🧺",
        title: "Sau khi nhổ",
        items: [
          "Nhổ lúc sáng sớm, rũ đất, bỏ lá vàng",
          "Để nơi râm mát, xếp nhẹ tay cho khỏi dập",
        ],
      },
    ],
    related: ["thuoc-an-toan"],
  },

  // ───────── Bắp ─────────
  {
    slug: "bap-trong",
    crop: "bap",
    topic: "trong",
    icon: "🌱",
    title: "Trồng bắp",
    summary: "Khoảng cách, tưới nước và làm cỏ để bắp trái to, đều.",
    aka: ["trồng bắp", "bắp nếp", "bắp ngọt", "ngô", "vun gốc"],
    sections: [
      {
        icon: "🛠️",
        title: "Làm đất, gieo",
        items: [
          "Đất cao, thoát nước tốt. Ruộng lúa chuyển qua bắp thì lên luống, đào rãnh",
          "Hàng cách hàng khoảng 70 phân, cây cách cây 20–25 phân",
          "Mỗi lỗ 1–2 hạt, sâu 3–4 phân. Sau 10 ngày tỉa còn 1 cây khỏe",
        ],
        tone: "green",
      },
      {
        icon: "💧",
        title: "Tưới nước",
        items: [
          "Giữ đất ẩm suốt vụ, nhất là lúc bắp trổ cờ, phun râu: thiếu nước lúc này trái lép đầu",
          "Mưa nhiều phải khơi rãnh, bắp rất sợ úng",
        ],
      },
      {
        icon: "🌿",
        title: "Làm cỏ, vun gốc",
        items: [
          "Làm cỏ 2 lần: khoảng 15 và 25 ngày sau gieo",
          "Vun gốc lần 2 kết hợp bón phân để cây đứng vững, đỡ đổ ngã",
          "Thăm đồng xem đọt bắp có phân sâu (dấu hiệu sâu keo mùa thu)",
        ],
      },
    ],
    related: ["bap-phan", "dat-phen"],
  },
  {
    slug: "bap-phan",
    crop: "bap",
    topic: "phan",
    icon: "🧺",
    title: "Bón phân cho bắp",
    summary: "Bắp ăn phân mạnh, bón 3 đợt, đợt cuối trước khi trổ cờ.",
    aka: ["phân bắp"],
    sections: [
      {
        icon: "📅",
        title: "Các đợt bón (tham khảo cho 1 công)",
        items: [
          "Bón lót: phân hữu cơ 100–200 ký nếu có, cộng DAP 5–7 ký",
          "Đợt 1 (10–12 ngày): urê 4–5 ký + kali 2–3 ký",
          "Đợt 2 (22–25 ngày, lúc vun gốc): urê 6–8 ký + kali 3 ký",
          "Đợt 3 (38–42 ngày, trước trổ cờ): urê 4–6 ký + kali 3–4 ký",
        ],
        tone: "green",
      },
      {
        icon: "⚠️",
        title: "Chú ý",
        items: [
          "Bón cách gốc 1 gang tay rồi lấp đất lại, đừng rải lên lá",
          "Đất khô thì tưới nước sau khi bón",
        ],
        tone: "amber",
      },
    ],
    related: ["phan-bon-co-ban", "bap-trong"],
  },
  {
    slug: "bap-thu",
    crop: "bap",
    topic: "thu",
    icon: "🌽",
    title: "Bẻ bắp đúng lúc",
    summary: "Biết khi nào bẻ bắp ăn tươi, khi nào bẻ bắp lấy hạt.",
    aka: ["bẻ bắp", "thu bắp"],
    sections: [
      {
        icon: "📅",
        title: "Khi nào bẻ",
        items: [
          "Bắp nếp, bắp ngọt ăn tươi: khoảng 18–22 ngày sau khi phun râu, râu đã chuyển nâu, bấm hạt thấy sữa đặc",
          "Bắp lấy hạt khô: lá bi khô vàng, chân hạt có chấm đen",
        ],
        tone: "green",
      },
      {
        icon: "🧺",
        title: "Sau khi bẻ",
        items: [
          "Bắp tươi phải bán trong ngày, để qua đêm mất ngọt",
          "Bắp hạt: phơi khô trái rồi mới tách hạt, cất nơi khô ráo để khỏi mốc",
        ],
      },
    ],
  },

  // ───────── Khoai lang ─────────
  {
    slug: "khoai-lang-trong",
    crop: "khoai_lang",
    topic: "trong",
    icon: "🌱",
    title: "Trồng khoai lang",
    summary: "Chọn hom, lên liếp cao, nhấc dây để củ to và đều.",
    aka: ["hom khoai", "dây khoai", "nhấc dây", "lên liếp"],
    sections: [
      {
        icon: "🌿",
        title: "Chọn hom",
        items: [
          "Lấy đoạn ngọn dài 25–30 phân, có 3–4 mắt, từ ruộng khoai khỏe không bị sùng",
          "Để hom chỗ râm 1–2 ngày cho héo nhẹ rồi trồng thì mau bén rễ",
        ],
        tone: "green",
      },
      {
        icon: "🛠️",
        title: "Lên liếp, trồng",
        items: [
          "Liếp cao 30–40 phân cho củ có chỗ phát triển và khỏi úng",
          "Đặt hom nằm xiên, vùi 2–3 mắt xuống đất, chừa ngọn lên trên",
          "Trồng xong tưới ẩm liền",
        ],
      },
      {
        icon: "🔄",
        title: "Chăm sóc",
        items: [
          "Khoảng 30 ngày: vun gốc, nhấc dây cho dây khỏi ra rễ ở đốt, củ chính mới to",
          "Giữ đất ẩm vừa phải, không để úng",
          "Ngưng tưới 10–15 ngày trước khi đào cho vỏ củ chắc, ít trầy",
          "Luân canh với lúa để giảm sùng, bọ hà",
        ],
      },
    ],
    related: ["khoai-lang-phan", "khoai-lang-thu"],
  },
  {
    slug: "khoai-lang-phan",
    crop: "khoai_lang",
    topic: "phan",
    icon: "🧺",
    title: "Bón phân cho khoai lang",
    summary: "Khoai cần nhiều kali để củ to; dư đạm thì chỉ ra dây.",
    aka: ["phân khoai"],
    sections: [
      {
        icon: "📅",
        title: "Cách bón",
        items: [
          "Bón lót lúc lên liếp: phân hữu cơ hoai + lân",
          "Lần 1 (khoảng 15 ngày): ít urê + kali để cây bén rễ, ra dây",
          "Lần 2 (khoảng 45 ngày): chủ yếu kali để nuôi củ",
        ],
        tone: "green",
      },
      {
        icon: "⚠️",
        title: "Chú ý",
        items: [
          "Dư đạm: dây xanh tốt mà củ nhỏ, ít củ",
          "Bón vào rãnh hai bên liếp rồi lấp đất lại",
        ],
        tone: "amber",
      },
    ],
    related: ["phan-bon-co-ban"],
  },
  {
    slug: "khoai-lang-thu",
    crop: "khoai_lang",
    topic: "thu",
    icon: "🍠",
    title: "Đào khoai, cất khoai",
    summary: "Đào khoai ít trầy, cất được lâu để chờ giá.",
    aka: ["đào khoai", "cất khoai", "bảo quản khoai"],
    sections: [
      {
        icon: "📅",
        title: "Khi nào đào",
        items: [
          "Khoảng 100–120 ngày tuỳ giống, lá già chuyển vàng",
          "Đào thử vài bụi xem củ đủ to chưa",
          "Đào lúc đất ráo, tránh ngày mưa",
        ],
        tone: "green",
      },
      {
        icon: "🧺",
        title: "Cất khoai",
        items: [
          "Nhẹ tay, đừng để củ trầy (trầy dễ thối)",
          "Hong khô chỗ mát vài ngày cho vết trầy se lại",
          "Lựa củ hư, củ có sùng ra riêng. Cất nơi thoáng, không đổ đống ướt",
        ],
      },
    ],
  },

  // ───────── Xoài ─────────
  {
    slug: "xoai-trong",
    crop: "xoai",
    topic: "trong",
    icon: "🌱",
    title: "Chăm vườn xoài: tỉa cành, xử lý ra hoa",
    summary: "Chăm cây sau thu hoạch, làm bông, giữ trái non.",
    aka: ["tỉa cành xoài", "xử lý ra hoa", "làm bông xoài", "bao trái xoài", "rụng trái"],
    sections: [
      {
        icon: "✂️",
        title: "Sau khi thu hoạch",
        items: [
          "Tỉa cành khô, cành sâu bệnh, cành mọc vô trong tán cho tán thoáng",
          "Bón phân phục hồi cho cây ra 2–3 đợt đọt mới",
          "Dọn sạch lá, trái rụng dưới gốc",
        ],
      },
      {
        icon: "🌸",
        title: "Xử lý ra hoa",
        items: [
          "Chỉ xử lý khi cây đã có đọt già, lá xanh đậm",
          "Hoạt chất hay dùng để làm bông: Paclobutrazol. Phải làm theo hướng dẫn trên nhãn hoặc của khuyến nông, dùng dư làm cây suy",
          "Khi ra bông tránh tưới quá nhiều, phun phòng bệnh thán thư cho bông",
        ],
        tone: "amber",
      },
      {
        icon: "🥭",
        title: "Giữ trái",
        items: [
          "Trái non hay rụng khi thiếu nước: tưới đều, đừng để đất khô rồi tưới ào",
          "Tỉa bớt trái méo, trái sâu, mỗi chùm để 1–2 trái",
          "Bao trái khoảng 45–60 ngày sau đậu trái: trái đẹp, ít ruồi đục, ít thuốc",
        ],
        tone: "green",
      },
    ],
    related: ["xoai-phan", "xoai-thu"],
  },
  {
    slug: "xoai-phan",
    crop: "xoai",
    topic: "phan",
    icon: "🧺",
    title: "Bón phân cho xoài",
    summary: "Bón theo 3 giai đoạn: sau thu hoạch, trước ra hoa, nuôi trái.",
    aka: ["phân xoài", "phân bón cây ăn trái"],
    sections: [
      {
        icon: "📅",
        title: "Ba lần bón chính",
        items: [
          "Sau thu hoạch: phân hữu cơ + NPK nhiều đạm để cây ra đọt",
          "Trước xử lý ra hoa: phân nhiều lân, kali, ngưng đạm để đọt già",
          "Nuôi trái (trái bằng ngón tay và khoảng 1 tháng trước thu): NPK nhiều kali cho trái ngọt, chắc",
          "Lượng bón tùy tuổi cây: hỏi khuyến nông hoặc đại lý, ghi rõ cây bao nhiêu năm",
        ],
        tone: "green",
      },
      {
        icon: "⚠️",
        title: "Chú ý",
        items: [
          "Rải phân theo mép tán (chỗ giọt nước mưa rơi), không đổ sát gốc",
          "Xới nhẹ đất, rải phân rồi tưới nước",
        ],
        tone: "amber",
      },
    ],
    related: ["phan-bon-co-ban", "phan-huu-co"],
  },
  {
    slug: "xoai-thu",
    crop: "xoai",
    topic: "thu",
    icon: "🥭",
    title: "Hái xoài",
    summary: "Hái đúng độ già, chừa cuống, tránh mủ để trái đẹp, bán được giá.",
    aka: ["hái xoài", "thu xoài", "mủ xoài"],
    sections: [
      {
        icon: "📅",
        title: "Khi nào hái",
        items: [
          "Khoảng 3–4 tháng sau đậu trái tuỳ giống",
          "Vai trái đầy, da chuyển màu nhạt, có lớp phấn trắng",
          "Không phun thuốc trong thời gian cách ly trước khi hái",
        ],
        tone: "green",
      },
      {
        icon: "✂️",
        title: "Cách hái",
        items: [
          "Dùng kéo cắt, chừa cuống 2–3 phân để mủ không chảy ra trái",
          "Úp trái xuống cho mủ chảy hết, đừng để mủ dính da trái (bị đốm đen)",
          "Lót rơm hoặc giấy trong sọt, xếp nhẹ tay",
        ],
      },
    ],
  },

  // ───────── Mít ─────────
  {
    slug: "mit-trong",
    crop: "mit",
    topic: "trong",
    icon: "🌱",
    title: "Chăm vườn mít",
    summary: "Tỉa trái, giữ gốc khô ráo để mít trái to, ít thối.",
    aka: ["mít thái", "tỉa trái mít", "thối gốc mít"],
    sections: [
      {
        icon: "🌳",
        title: "Chăm cây",
        items: [
          "Mít rất sợ úng: lên mô cao, đào mương thoát nước tốt",
          "Tỉa cành sát gốc và cành vô trong tán cho thoáng",
          "Tủ gốc bằng rơm, cỏ khô mùa nắng, chừa trống quanh thân cho khỏi ẩm",
        ],
      },
      {
        icon: "🍈",
        title: "Tỉa và bao trái",
        items: [
          "Mỗi chùm chỉ để 1 trái đẹp nhất, bỏ trái méo",
          "Cây nhỏ đừng để quá nhiều trái, cây suy",
          "Bao trái khoảng 30–45 ngày sau đậu để tránh sâu đục trái",
        ],
        tone: "green",
      },
    ],
    related: ["mit-phan", "mit-thu"],
  },
  {
    slug: "mit-phan",
    crop: "mit",
    topic: "phan",
    icon: "🧺",
    title: "Bón phân cho mít",
    summary: "Bón đều quanh năm, ưu tiên hữu cơ để cây bền.",
    aka: ["phân mít"],
    sections: [
      {
        icon: "📅",
        title: "Cách bón",
        items: [
          "Mỗi năm 1–2 lần phân hữu cơ hoai, rải quanh mép tán",
          "Sau thu hoạch: NPK để cây hồi sức, ra đọt",
          "Nuôi trái: NPK nhiều kali cho múi dày, ngọt",
          "Chia nhỏ ra bón nhiều lần, mỗi lần ít, tốt hơn bón một lần nhiều",
        ],
        tone: "green",
      },
    ],
    related: ["phan-huu-co", "phan-bon-co-ban"],
  },
  {
    slug: "mit-thu",
    crop: "mit",
    topic: "thu",
    icon: "🍈",
    title: "Cắt mít đúng độ",
    summary: "Biết khi nào mít già để cắt, chín đều, múi ngon.",
    aka: ["cắt mít", "mít già", "thu mít"],
    sections: [
      {
        icon: "📅",
        title: "Khi nào cắt",
        items: [
          "Khoảng 4–5 tháng sau đậu trái",
          "Gai mít nở to, thưa ra, bấm gai thấy mềm",
          "Lấy tay gõ nghe tiếng bộp bộp (mít non nghe chắc, cứng)",
          "Lá gần cuống trái chuyển vàng",
        ],
        tone: "green",
      },
      {
        icon: "🧺",
        title: "Sau khi cắt",
        items: [
          "Cắt chừa cuống, để mủ chảy bớt rồi mới chở",
          "Đừng để trái rơi xuống đất, dập là mau thối",
        ],
      },
    ],
  },

  // ───────── Bài chung ─────────
  {
    slug: "lich-mua-vu",
    topic: "chung",
    icon: "📅",
    title: "Lịch mùa vụ lúa ở miền Tây",
    summary: "Ba vụ lúa trong năm và vì sao nên xuống giống theo lịch của xã.",
    aka: ["đông xuân", "hè thu", "thu đông", "vụ 3", "xuống giống né rầy", "lịch thời vụ"],
    sections: [
      {
        icon: "🌾",
        title: "Ba vụ lúa (tháng dương lịch, tuỳ tỉnh)",
        items: [
          "Đông Xuân: sạ khoảng tháng 11–12, gặt tháng 2–3. Vụ ăn chắc nhất, năng suất cao",
          "Hè Thu: sạ khoảng tháng 4–5, gặt tháng 7–8. Mưa nhiều, sâu bệnh nhiều hơn",
          "Thu Đông (vụ 3): sạ khoảng tháng 8–9, chỉ làm ở vùng có đê bao chắc vì trùng mùa nước nổi",
        ],
      },
      {
        icon: "📢",
        title: "Xuống giống theo lịch xã",
        items: [
          "Mỗi vụ xã, huyện có thông báo lịch xuống giống né rầy: nghe loa, hỏi khuyến nông",
          "Sạ đồng loạt cả cánh đồng thì rầy không có chỗ chuyền qua, đỡ phun thuốc",
          "Sạ sớm hoặc trễ quá so với cả xóm thì ruộng mình dễ bị rầy, chuột dồn tới",
        ],
        tone: "green",
      },
      {
        icon: "🌊",
        title: "Để ý thời tiết",
        items: [
          "Mùa khô (tháng 2–4): coi chừng nước mặn vào sâu, xem bài Nước mặn",
          "Mùa lũ (tháng 9–11): gia cố bờ bao, chuẩn bị máy bơm",
          "Xem chip Thời tiết trong app trước khi bón phân, phun thuốc",
        ],
      },
    ],
    related: ["nuoc-man", "lua-trong"],
  },
  {
    slug: "phan-bon-co-ban",
    topic: "chung",
    icon: "🧪",
    title: "Hiểu phân bón: đạm, lân, kali",
    summary: "Đọc số trên bao phân, biết phân nào giúp gì, bón sao cho đỡ tốn.",
    aka: ["NPK", "đạm", "lân", "kali", "urê", "DAP", "20-20-15", "đọc bao phân", "phân giả"],
    sections: [
      {
        icon: "🔤",
        title: "Ba chất chính",
        items: [
          "Đạm (N): cho lá xanh, cây lớn. Phân urê có nhiều đạm nhất",
          "Lân (P): cho rễ khỏe, ra hoa. Có trong DAP, lân nung chảy, super lân",
          "Kali (K): cho trái chắc, ngọt, hạt mẩy, cây cứng. Phân kali đỏ (KCl)",
        ],
      },
      {
        icon: "🔢",
        title: "Đọc số trên bao",
        items: [
          "Ba con số như 20-20-15 là phần trăm đạm, lân, kali",
          "Ví dụ 1 bao 50 ký loại 20-20-15 có 10 ký đạm, 10 ký lân, 7,5 ký kali",
          "Số càng cao thì phân càng mạnh, bón ít hơn",
        ],
      },
      {
        icon: "💡",
        title: "Bón cho đỡ tốn",
        items: [
          "Bón cân đối, đừng chỉ bón urê: cây yếu, dễ bệnh",
          "Chia ra nhiều lần, mỗi lần vừa đủ, đỡ hao hơn bón một lần nhiều",
          "Kết hợp phân hữu cơ để đất tơi, giữ phân lâu",
        ],
        tone: "green",
      },
      {
        icon: "⚠️",
        title: "Tránh phân giả",
        items: [
          "Mua ở đại lý quen, có giấy phép, lấy hoá đơn",
          "Bao phải có tên công ty, địa chỉ, số lô, hạn dùng",
          "Giá rẻ bất thường thì nghi ngờ",
        ],
        tone: "amber",
      },
    ],
    related: ["phan-huu-co", "dat-phen"],
  },
  {
    slug: "phan-huu-co",
    topic: "chung",
    icon: "♻️",
    title: "Tự ủ phân hữu cơ từ rơm, phân chuồng",
    summary: "Ủ rơm rạ, phân chuồng thành phân bón, đỡ tiền phân, đất tốt hơn.",
    aka: ["ủ phân", "trichoderma", "phân chuồng", "rơm rạ", "phân vi sinh", "đốt rơm"],
    sections: [
      {
        icon: "🧺",
        title: "Cần chuẩn bị",
        items: [
          "Rơm rạ, lá cây, cỏ, phân bò, phân heo, phân gà",
          "Chế phẩm vi sinh có nấm Trichoderma (mua ở đại lý, trạm khuyến nông)",
          "Bạt hoặc lá chuối để đậy",
        ],
      },
      {
        icon: "🔄",
        title: "Cách ủ",
        items: [
          "Rải từng lớp: rơm, cỏ dày khoảng 1 gang tay, rồi một lớp phân chuồng",
          "Rắc chế phẩm vi sinh theo hướng dẫn trên gói, tưới nước cho ẩm (bóp thấy rịn nước là được)",
          "Chất cao khoảng 1 mét, đậy kín",
          "Mỗi 2–3 tuần đảo đống một lần, thêm nước nếu khô",
          "Sau 1,5–2 tháng phân hoai: màu nâu đen, tơi, hết mùi hôi",
        ],
        tone: "green",
      },
      {
        icon: "💡",
        title: "Lợi ích",
        items: [
          "Đỡ phải đốt rơm (khói độc, mất chất cho đất)",
          "Đất tơi, giữ nước, rễ khỏe, bớt bệnh từ đất",
          "Bón phân hoai, không bón phân tươi chưa ủ (dễ mang mầm bệnh, cháy rễ)",
        ],
      },
    ],
    related: ["phan-bon-co-ban"],
  },
  {
    slug: "dat-phen",
    topic: "chung",
    icon: "🟫",
    title: "Đất phèn: nhận biết và cải tạo",
    summary: "Biết ruộng có phèn, làm sao để lúa, rau vẫn lên tốt.",
    aka: ["phèn", "nước phèn", "đất chua", "bón vôi", "rửa phèn"],
    sections: [
      {
        icon: "👀",
        title: "Dấu hiệu phèn",
        items: [
          "Nước trong veo, có váng vàng hoặc đỏ như rỉ sét trên mặt",
          "Đất có đốm vàng như rơm, mùi hôi trứng thối khi đào sâu",
          "Lúa mới sạ chết rễ, rễ màu nâu đỏ; cây còi, lá có chấm nâu",
        ],
      },
      {
        icon: "🛠️",
        title: "Cải tạo",
        items: [
          "Bón vôi bột lúc làm đất: khoảng 20–50 ký mỗi công tuỳ nặng nhẹ, rải trước khi sạ, trồng vài ngày",
          "Rửa phèn: cho nước vào ngâm rồi tháo ra vài lần trước khi sạ",
          "Không cày quá sâu làm lật tầng đất phèn lên mặt",
          "Bón thêm lân (lân nung chảy rất hợp đất phèn) và phân hữu cơ",
          "Giữ nước trong ruộng, đừng để ruộng khô nứt rồi cho nước vào lại liên tục ở vùng phèn nặng",
        ],
        tone: "green",
      },
    ],
    related: ["phan-bon-co-ban", "nuoc-man"],
  },
  {
    slug: "nuoc-man",
    topic: "chung",
    icon: "🌊",
    title: "Nước mặn mùa khô: phòng và đối phó",
    summary: "Theo dõi độ mặn, trữ nước ngọt, giữ ruộng vườn qua mùa khô.",
    aka: ["mặn", "xâm nhập mặn", "độ mặn", "hạn mặn", "nước lợ", "trữ nước"],
    sections: [
      {
        icon: "📢",
        title: "Theo dõi",
        items: [
          "Mùa khô, nhất là tháng 2–4, nghe thông báo độ mặn của xã, đài tỉnh",
          "Mua hoặc mượn máy đo độ mặn cầm tay để đo nước trước khi bơm vào",
          "Rau màu và cây ăn trái: chỉ tưới nước dưới khoảng 1 phần ngàn (1‰). Lúa chịu được hơn chút nhưng nên dưới 2 phần ngàn",
        ],
      },
      {
        icon: "💧",
        title: "Chuẩn bị",
        items: [
          "Trữ nước ngọt trong mương, ao, túi trữ nước từ cuối mùa mưa",
          "Đắp đập tạm, đóng cống khi nước mặn lên",
          "Xuống giống sớm cho kịp thu hoạch trước khi mặn tới, dùng giống chịu mặn nếu vùng hay bị",
        ],
        tone: "green",
      },
      {
        icon: "⚠️",
        title: "Khi đã bị mặn",
        items: [
          "Ngưng bơm nước mặn vào ruộng, vườn",
          "Tủ gốc cây ăn trái bằng rơm, cỏ để giữ ẩm",
          "Có nước ngọt lại thì tưới rửa mặn cho đất",
          "Cây ăn trái bị cháy lá mặn: hỏi khuyến nông cách cứu cây",
        ],
        tone: "amber",
      },
    ],
    related: ["lich-mua-vu", "dat-phen"],
  },
  {
    slug: "thuoc-an-toan",
    topic: "chung",
    icon: "🧴",
    title: "Dùng thuốc bảo vệ thực vật an toàn",
    summary: "Giữ an toàn cho mình, gia đình và người ăn nông sản.",
    aka: ["thuốc sâu", "phun thuốc", "thời gian cách ly", "ngộ độc thuốc", "4 đúng", "bảo hộ", "vỏ chai thuốc"],
    sections: [
      {
        icon: "✅",
        title: "4 đúng",
        items: [
          "Đúng thuốc: đúng loại sâu bệnh, thuốc có trong danh mục được phép",
          "Đúng lúc: khi sâu còn non, bệnh mới chớm",
          "Đúng liều: theo nhãn, không tự tăng liều, không trộn nhiều thuốc",
          "Đúng cách: phun đúng chỗ sâu bệnh ở (gốc, mặt dưới lá)",
        ],
        tone: "green",
      },
      {
        icon: "🦺",
        title: "Khi phun",
        items: [
          "Đeo khẩu trang, kính, găng tay, áo dài tay, ủng",
          "Phun lúc sáng sớm hoặc chiều mát, không phun khi gió mạnh hoặc sắp mưa",
          "Đứng đầu gió, không ăn uống, hút thuốc khi đang phun",
          "Phun xong tắm rửa, giặt đồ riêng",
        ],
      },
      {
        icon: "📅",
        title: "Thời gian cách ly",
        items: [
          "Trên nhãn có ghi số ngày ngưng thuốc: phải đủ số ngày đó mới được thu hoạch",
          "Rau ăn lá thu nhanh nên càng phải chú ý",
          "Bán nông sản còn tồn thuốc là mất uy tín, mất mối",
        ],
        tone: "amber",
      },
      {
        icon: "🚨",
        title: "Nếu bị ngộ độc",
        items: [
          "Đưa người ra chỗ thoáng, cởi đồ dính thuốc, rửa da bằng nhiều nước sạch",
          "Mang theo chai hoặc nhãn thuốc, đưa ngay tới trạm y tế gần nhất, gọi 115",
          "Không tự gây nôn nếu không có người hướng dẫn",
        ],
        tone: "red",
      },
      {
        icon: "🗑️",
        title: "Cất và bỏ",
        items: [
          "Cất thuốc trong tủ có khoá, xa bếp, xa tầm tay trẻ em",
          "Không đựng thuốc trong chai nước uống",
          "Vỏ chai, bao thuốc bỏ vào bể chứa ở đồng, không vứt xuống sông, kênh",
        ],
      },
    ],
    related: ["thien-dich"],
  },
  {
    slug: "thien-dich",
    topic: "chung",
    icon: "🐞",
    title: "Thiên địch: bạn của nhà nông",
    summary: "Giữ con có ích trên đồng để đỡ phải phun thuốc.",
    aka: ["thiên địch", "IPM", "bọ rùa", "nhện", "ong ký sinh", "ruộng bờ hoa", "ít thuốc"],
    sections: [
      {
        icon: "🐞",
        title: "Con có ích hay gặp",
        items: [
          "Nhện, bọ rùa, kiến ba khoang: ăn rầy, sâu non",
          "Ong ký sinh: đẻ vào trứng sâu, làm sâu không nở được",
          "Ếch, nhái, chim: ăn sâu, rầy",
        ],
      },
      {
        icon: "🛡️",
        title: "Giữ thiên địch",
        items: [
          "Lúa 40 ngày đầu hạn chế phun thuốc trừ sâu",
          "Chỉ phun khi sâu, rầy vượt mức (xem từng bài sâu bệnh)",
          "Ưu tiên thuốc sinh học, thuốc chọn lọc ít hại thiên địch",
          "Trồng hoa trên bờ (cúc, mè, đậu bắp) làm chỗ ở cho ong ký sinh",
        ],
        tone: "green",
      },
      {
        icon: "👀",
        title: "Thăm đồng đúng cách",
        items: [
          "Đi chéo ruộng, xem 10–20 bụi ở nhiều chỗ",
          "Đếm cả sâu hại và thiên địch: thiên địch nhiều thì chưa cần phun",
        ],
      },
    ],
    related: ["thuoc-an-toan", "lua-trong"],
  },
];

export const findArticle = (slug: string) => ARTICLES.find((a) => a.slug === slug);
export const articlesOf = (crop: string) => ARTICLES.filter((a) => a.crop === crop);
export const generalArticles = () => ARTICLES.filter((a) => !a.crop);

/** Tìm theo tên bài, tóm tắt, từ hay gõ (không phân biệt dấu). */
export function searchArticles(q: string) {
  const n = norm(q);
  if (!n) return [];
  return ARTICLES.filter((a) => [a.title, a.summary, ...(a.aka ?? [])].some((s) => norm(s).includes(n)));
}
