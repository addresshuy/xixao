/**
 * Sổ tay sâu bệnh hay gặp ở ĐBSCL cho 7 loại cây trong crops.ts.
 * Nội dung tham khảo, viết ngắn cho người lớn tuổi đọc. Chỉ nêu HOẠT CHẤT, không nêu tên thuốc thương mại.
 * `fromDay` / `toDay` tính từ ngày bắt đầu của thửa (giống `day` trong CropTask), để biết bệnh nào đúng giai đoạn.
 * Cần người có chuyên môn (cán bộ khuyến nông) đọc lại trước khi pilot.
 */
export type Pest = {
  key: string;
  crop: string;
  icon: string;
  name: string;
  kind: "sau" | "benh" | "khac";
  /** Tên gọi khác người dân hay dùng, để tìm kiếm. */
  aka?: string[];
  fromDay: number;
  toDay: number;
  /** Lúc hay gặp: giai đoạn cây + thời tiết. */
  when: string;
  signs: string[];
  prevent: string[];
  treat: string[];
  /** Hoạt chất tham khảo (không phải tên thuốc). */
  actives?: string[];
  /** Thường phải phun thuốc: hiện nút "Thuê người phun thuốc". */
  spray: boolean;
};

export const KIND_LABEL: Record<Pest["kind"], string> = { sau: "Sâu, rầy", benh: "Bệnh", khac: "Khác" };

export const PESTS: Pest[] = [
  // ───────── Lúa ─────────
  {
    key: "oc-buou-vang",
    crop: "lua",
    icon: "🐌",
    name: "Ốc bươu vàng",
    kind: "khac",
    aka: ["ốc", "ốc cắn lúa"],
    fromDay: -3,
    toDay: 15,
    when: "Mới sạ đến khoảng 15 ngày, ruộng còn nước.",
    signs: ["Lúa non bị cắn đứt ngang, ruộng thưa từng chỗ", "Trứng ốc màu hồng bám trên cọc, bờ ruộng"],
    prevent: ["Làm mương nhỏ quanh ruộng để ốc tụ lại", "Cắm cọc tre cho ốc đẻ rồi gom trứng huỷ", "Giữ nước thấp, xăm xắp mặt ruộng 7 ngày đầu"],
    treat: ["Nhặt ốc, gom trứng mỗi sáng sớm", "Nếu ốc nhiều: rải thuốc diệt ốc lúc ruộng còn ít nước, giữ nước 2–3 ngày"],
    actives: ["Niclosamide", "Metaldehyde"],
    spray: false,
  },
  {
    key: "ray-nau",
    crop: "lua",
    icon: "🦗",
    name: "Rầy nâu",
    kind: "sau",
    aka: ["rầy", "cháy rầy"],
    fromDay: 15,
    toDay: 90,
    when: "Suốt vụ, nhiều nhất khi lúa đẻ nhánh và lúc làm đòng. Trời ẩm, bón nhiều phân đạm thì rầy nhiều.",
    signs: ["Rầy nhỏ màu nâu bám dưới gốc lúa", "Lúa vàng rồi khô từng chòm tròn (cháy rầy)"],
    prevent: ["Sạ thưa, sạ đồng loạt theo lịch xuống giống của xã", "Không bón dư phân đạm", "40 ngày đầu không phun thuốc trừ sâu để giữ thiên địch (nhện, bọ rùa)", "Thăm đồng mỗi tuần, vạch gốc lúa xem rầy"],
    treat: ["Chỉ phun khi mỗi bụi có trên 3 con rầy", "Rẽ lúa, phun sát gốc, phun lúc chiều mát", "Nếu cháy rầy lan rộng: báo cán bộ khuyến nông xã"],
    actives: ["Pymetrozine", "Dinotefuran", "Buprofezin"],
    spray: true,
  },
  {
    key: "dao-on",
    crop: "lua",
    icon: "🍂",
    name: "Đạo ôn (cháy lá, thối cổ bông)",
    kind: "benh",
    aka: ["đạo ôn", "cháy lá", "thối cổ bông", "cổ gié"],
    fromDay: 15,
    toDay: 75,
    when: "Lúa đẻ nhánh (đạo ôn lá) và lúc trổ (đạo ôn cổ bông). Hay bùng khi trời âm u, sương nhiều, đêm lạnh.",
    signs: ["Vết bệnh hình mắt én (hình thoi), giữa xám trắng, viền nâu", "Cổ bông bị thâm đen, bông gãy gục, hạt lép trắng"],
    prevent: ["Dùng giống kháng đạo ôn", "Không bón dư đạm; khi thấy bệnh thì ngưng bón đạm", "Phun phòng trước trổ 5–7 ngày nếu vùng hay bị"],
    treat: ["Phun thuốc trị đạo ôn ngay khi thấy vết bệnh", "Giữ nước trong ruộng"],
    actives: ["Tricyclazole", "Isoprothiolane"],
    spray: true,
  },
  {
    key: "sau-cuon-la",
    crop: "lua",
    icon: "🐛",
    name: "Sâu cuốn lá nhỏ",
    kind: "sau",
    aka: ["sâu cuốn lá", "lá trắng"],
    fromDay: 20,
    toDay: 60,
    when: "Lúa đẻ nhánh đến làm đòng.",
    signs: ["Lá lúa bị cuốn thành ống dọc", "Mặt lá bị ăn thành vệt trắng dài"],
    prevent: ["40 ngày đầu lúa tự bù được, chưa cần phun", "Giữ thiên địch: ong ký sinh, nhện"],
    treat: ["Chỉ phun khi lúa làm đòng mà sâu nhiều (trên 2 con mỗi bụi)", "Phun lúc sâu còn non, chiều mát"],
    actives: ["Chlorantraniliprole", "Emamectin benzoate"],
    spray: true,
  },
  {
    key: "chay-bia-la",
    crop: "lua",
    icon: "🥀",
    name: "Cháy bìa lá (bạc lá)",
    kind: "benh",
    aka: ["bạc lá", "cháy bìa", "cháy lá vi khuẩn"],
    fromDay: 30,
    toDay: 85,
    when: "Sau mưa giông, gió mạnh làm rách lá; bón nhiều đạm.",
    signs: ["Mép lá vàng rồi khô trắng từ chóp xuống, mép vết bệnh gợn sóng", "Sáng sớm có giọt nhựa vàng đục ở mép lá"],
    prevent: ["Bón cân đối, thêm phân kali", "Không bón đạm sau mưa giông", "Vệ sinh rơm rạ, cỏ bờ"],
    treat: ["Ngưng bón đạm, rút bớt nước vài ngày", "Bệnh do vi khuẩn: hỏi cán bộ khuyến nông loại thuốc trừ vi khuẩn được phép dùng"],
    actives: ["Thuốc gốc đồng (Copper)"],
    spray: true,
  },
  {
    key: "kho-van",
    crop: "lua",
    icon: "🍄",
    name: "Khô vằn",
    kind: "benh",
    aka: ["đốm vằn", "ung thư lúa"],
    fromDay: 40,
    toDay: 80,
    when: "Lúa đứng cái đến trổ, ruộng dày, ẩm, bón nhiều đạm.",
    signs: ["Vết loang lổ như da rắn trên bẹ lá gần mặt nước", "Bệnh leo dần lên lá trên"],
    prevent: ["Sạ thưa vừa phải", "Bón cân đối, không dư đạm"],
    treat: ["Phun thuốc vào phần gốc và bẹ lúa khi bệnh mới xuất hiện"],
    actives: ["Hexaconazole", "Validamycin"],
    spray: true,
  },
  {
    key: "lem-lep-hat",
    crop: "lua",
    icon: "🌾",
    name: "Lem lép hạt",
    kind: "benh",
    aka: ["lem lép", "hạt lem", "lép hạt"],
    fromDay: 60,
    toDay: 90,
    when: "Lúc lúa trổ, nhất là khi mưa nhiều, ẩm độ cao.",
    signs: ["Vỏ hạt có đốm nâu, đen", "Nhiều hạt lép, gạo kém"],
    prevent: ["Phun phòng 2 lần: lúc lúa trổ lẹt xẹt và lúc trổ đều"],
    treat: ["Phun thuốc trừ nấm phổ rộng lúc trổ, tránh phun lúc lúa đang phơi màu buổi sáng"],
    actives: ["Difenoconazole + Propiconazole", "Azoxystrobin"],
    spray: true,
  },

  // ───────── Rau muống ─────────
  {
    key: "sau-khoang-rau-muong",
    crop: "rau_muong",
    icon: "🐛",
    name: "Sâu khoang (sâu ăn tạp)",
    kind: "sau",
    aka: ["sâu ăn lá", "sâu ăn tạp", "sâu khoang"],
    fromDay: 5,
    toDay: 30,
    when: "Mùa khô, nắng nóng.",
    signs: ["Lá bị ăn thủng lỗ, chỉ còn gân", "Ổ trứng phủ lông vàng dưới mặt lá"],
    prevent: ["Ngắt bỏ ổ trứng và lá có sâu non tụ tập", "Dọn sạch cỏ bờ"],
    treat: ["Ưu tiên thuốc sinh học vì rau thu hoạch sớm", "Phun chiều mát; nhớ thời gian cách ly ghi trên nhãn trước khi cắt rau"],
    actives: ["Bacillus thuringiensis (Bt)", "Emamectin benzoate"],
    spray: true,
  },
  {
    key: "gi-sat-trang",
    crop: "rau_muong",
    icon: "⚪",
    name: "Gỉ sắt trắng",
    kind: "benh",
    aka: ["gỉ trắng", "rỉ trắng", "phồng lá"],
    fromDay: 7,
    toDay: 30,
    when: "Mùa mưa, trời ẩm, sương nhiều.",
    signs: ["Mặt dưới lá có mụn trắng như vôi", "Lá, thân bị phồng, cong queo"],
    prevent: ["Gieo thưa, liếp cao thoát nước", "Luân canh, không trồng rau muống liên tục một chỗ"],
    treat: ["Cắt bỏ phần bị bệnh nặng", "Phun thuốc trừ nấm, đúng thời gian cách ly"],
    actives: ["Metalaxyl", "Mancozeb"],
    spray: true,
  },

  // ───────── Cải ─────────
  {
    key: "sau-to",
    crop: "cai",
    icon: "🐛",
    name: "Sâu tơ",
    kind: "sau",
    aka: ["sâu tơ", "sâu xanh nhỏ"],
    fromDay: 5,
    toDay: 35,
    when: "Mùa khô, cải trồng liên tục.",
    signs: ["Sâu nhỏ màu xanh, động vào thì búng mình nhả tơ", "Lá thủng lỗ chi chít, còn lớp màng mỏng"],
    prevent: ["Luân canh với cây khác họ (lúa, hành)", "Trồng xen hành, ngò để xua bướm", "Che lưới nếu được"],
    treat: ["Sâu tơ quen thuốc rất nhanh: đổi thuốc khác nhóm mỗi lần phun", "Ưu tiên thuốc sinh học, đúng thời gian cách ly"],
    actives: ["Bacillus thuringiensis (Bt)", "Spinosad", "Emamectin benzoate"],
    spray: true,
  },
  {
    key: "bo-nhay",
    crop: "cai",
    icon: "🪲",
    name: "Bọ nhảy",
    kind: "sau",
    aka: ["bọ nhảy", "bọ chét"],
    fromDay: 0,
    toDay: 25,
    when: "Cây con mới mọc, đất khô.",
    signs: ["Con bọ nhỏ màu đen sọc vàng, đụng vào là nhảy", "Lá non bị ăn thủng lỗ nhỏ li ti"],
    prevent: ["Cày phơi đất, rắc vôi trước khi gieo", "Luân canh với lúa nước"],
    treat: ["Tưới ẩm đều", "Nếu nhiều: phun thuốc thời gian cách ly ngắn, phun cả mặt đất quanh gốc"],
    spray: true,
  },
  {
    key: "thoi-nhun",
    crop: "cai",
    icon: "💧",
    name: "Thối nhũn",
    kind: "benh",
    aka: ["thối nhũn", "thối gốc", "úng"],
    fromDay: 10,
    toDay: 40,
    when: "Mưa nhiều, đất úng nước, cây bị dập.",
    signs: ["Gốc, bẹ lá thối nhũn, có mùi hôi", "Cây héo rũ, nhổ lên dễ đứt"],
    prevent: ["Lên liếp cao, thoát nước tốt", "Tránh làm dập cây khi làm cỏ"],
    treat: ["Nhổ bỏ cây bệnh, rắc vôi chỗ đó", "Bệnh do vi khuẩn: hỏi cán bộ khuyến nông thuốc gốc đồng phù hợp"],
    actives: ["Thuốc gốc đồng (Copper)"],
    spray: false,
  },

  // ───────── Bắp ─────────
  {
    key: "sau-keo-mua-thu",
    crop: "bap",
    icon: "🐛",
    name: "Sâu keo mùa thu",
    kind: "sau",
    aka: ["sâu keo", "sâu đục nõn"],
    fromDay: 5,
    toDay: 50,
    when: "Bắp 2–8 lá là lúc sâu phá mạnh nhất.",
    signs: ["Nõn bắp bị ăn nham nhở, có phân sâu như mạt cưa", "Sâu có hình chữ Y ngược màu trắng trên đầu"],
    prevent: ["Thăm ruộng 3–5 ngày một lần lúc bắp còn nhỏ", "Gieo đồng loạt, dọn tàn dư vụ trước"],
    treat: ["Phun thẳng vào nõn lúc sáng sớm hoặc chiều tối (sâu bò ra ăn)", "Phun khi sâu còn nhỏ, sâu lớn rất khó trị"],
    actives: ["Emamectin benzoate", "Chlorantraniliprole", "Spinetoram"],
    spray: true,
  },
  {
    key: "sau-duc-than-bap",
    crop: "bap",
    icon: "🪱",
    name: "Sâu đục thân bắp",
    kind: "sau",
    aka: ["đục thân", "sâu đục bắp"],
    fromDay: 20,
    toDay: 80,
    when: "Từ lúc bắp 6–8 lá đến khi có trái.",
    signs: ["Lỗ đục trên thân, có mùn phân đùn ra", "Cờ bị gãy, thân dễ gãy khi gió"],
    prevent: ["Cày phơi đất, dọn thân bắp vụ trước"],
    treat: ["Phun vào nõn và nách lá khi thấy lỗ đục mới"],
    actives: ["Chlorantraniliprole"],
    spray: true,
  },
  {
    key: "kho-van-bap",
    crop: "bap",
    icon: "🍄",
    name: "Khô vằn bắp",
    kind: "benh",
    aka: ["khô vằn", "đốm vằn"],
    fromDay: 30,
    toDay: 85,
    when: "Mưa nhiều, trồng dày, ẩm.",
    signs: ["Vết loang lổ như da rắn trên bẹ lá gốc", "Bệnh lan lên bẹ trái, trái lép"],
    prevent: ["Trồng mật độ vừa phải", "Bóc bỏ lá già gốc cho thoáng"],
    treat: ["Phun thuốc vào phần gốc khi bệnh mới xuất hiện"],
    actives: ["Validamycin", "Hexaconazole"],
    spray: true,
  },

  // ───────── Khoai lang ─────────
  {
    key: "bo-ha",
    crop: "khoai_lang",
    icon: "🐜",
    name: "Bọ hà (sùng khoai)",
    kind: "sau",
    aka: ["sùng", "bọ hà", "khoai hà", "khoai đắng"],
    fromDay: 40,
    toDay: 120,
    when: "Lúc có củ, nhất là mùa khô đất nứt nẻ.",
    signs: ["Củ có lỗ đục, ruột thâm đen, ăn bị đắng", "Con bọ cánh xanh đen, cổ đỏ cam bò trên dây"],
    prevent: ["Luân canh với lúa nước (ngập nước diệt bọ hà)", "Hom sạch, lấy ngọn không lấy gốc", "Vun kín gốc, tưới đủ ẩm cho đất không nứt", "Thu hoạch đúng lúc, không để củ lâu trong đất"],
    treat: ["Dùng bẫy pheromone dụ con trưởng thành", "Phun hoặc rải thuốc theo hướng dẫn khi mật độ cao"],
    spray: true,
  },
  {
    key: "sau-duc-day",
    crop: "khoai_lang",
    icon: "🪱",
    name: "Sâu đục dây",
    kind: "sau",
    aka: ["đục dây", "đục thân khoai"],
    fromDay: 20,
    toDay: 90,
    when: "Dây đang bò mạnh.",
    signs: ["Dây phình to, có lỗ đục và phân sâu", "Ngọn héo"],
    prevent: ["Hom sạch, dọn dây khoai vụ trước"],
    treat: ["Cắt bỏ đoạn dây bị đục", "Nếu nhiều: phun thuốc vào gốc dây"],
    actives: ["Chlorantraniliprole"],
    spray: true,
  },

  // ───────── Xoài ─────────
  {
    key: "ray-bong-xoai",
    crop: "xoai",
    icon: "🦗",
    name: "Rầy bông xoài",
    kind: "sau",
    aka: ["rầy xoài", "rầy bông"],
    fromDay: 5,
    toDay: 40,
    when: "Lúc xoài ra bông đến trái non.",
    signs: ["Rầy nhỏ nhảy nhiều quanh chùm bông", "Bông khô, rụng; lá có lớp bồ hóng đen"],
    prevent: ["Tỉa cành cho tán thông thoáng", "Thăm vườn khi vừa nhú bông"],
    treat: ["Phun lúc bông mới nhú, trước khi bông nở", "Không phun lúc bông đang nở rộ để giữ côn trùng thụ phấn"],
    actives: ["Buprofezin", "Abamectin"],
    spray: true,
  },
  {
    key: "than-thu-xoai",
    crop: "xoai",
    icon: "🍂",
    name: "Thán thư",
    kind: "benh",
    aka: ["thán thư", "đen bông", "đốm trái"],
    fromDay: 0,
    toDay: 115,
    when: "Mùa mưa, sương nhiều; hại bông, trái non và trái chín.",
    signs: ["Bông đen, khô rồi rụng", "Trái có đốm đen lõm, lan rộng khi chín"],
    prevent: ["Tỉa cành, dọn lá và trái bệnh", "Bao trái sớm", "Phun phòng lúc ra bông và trái non"],
    treat: ["Phun thuốc trừ nấm, đổi hoạt chất giữa các lần phun"],
    actives: ["Azoxystrobin", "Difenoconazole", "Mancozeb"],
    spray: true,
  },
  {
    key: "bo-tri-xoai",
    crop: "xoai",
    icon: "🦟",
    name: "Bọ trĩ",
    kind: "sau",
    aka: ["bù lạch", "bọ trĩ", "da lu", "trái sần"],
    fromDay: 10,
    toDay: 60,
    when: "Mùa nắng, bông và trái non.",
    signs: ["Vỏ trái non bị sần, nứt, màu xám bạc", "Đọt non cong queo"],
    prevent: ["Tưới phun mưa làm ẩm tán vào mùa khô", "Bao trái sớm"],
    treat: ["Phun khi trái còn non, phun kỹ vào chùm trái"],
    actives: ["Abamectin", "Spinetoram"],
    spray: true,
  },
  {
    key: "ruoi-duc-trai",
    crop: "xoai",
    icon: "🪰",
    name: "Ruồi vàng đục trái",
    kind: "sau",
    aka: ["ruồi vàng", "dòi trái", "trái bị dòi"],
    fromDay: 70,
    toDay: 120,
    when: "Trái sắp chín.",
    signs: ["Trái có chấm nhỏ, chỗ đó thối mềm", "Bên trong có dòi"],
    prevent: ["Bao trái từ sớm", "Treo bẫy dẫn dụ ruồi đực", "Nhặt trái rụng, chôn sâu hoặc ngâm nước"],
    treat: ["Phun bả protein dụ ruồi lên tán, không phun thẳng vào trái"],
    actives: ["Methyl eugenol (bẫy)"],
    spray: false,
  },

  // ───────── Mít ─────────
  {
    key: "sau-duc-trai-mit",
    crop: "mit",
    icon: "🐛",
    name: "Sâu đục trái",
    kind: "sau",
    aka: ["đục trái", "sâu mít"],
    fromDay: 15,
    toDay: 120,
    when: "Trái còn non đến lúc lớn.",
    signs: ["Lỗ đục trên trái, có phân sâu và mủ chảy ra", "Trái thối từng mảng"],
    prevent: ["Tỉa bớt trái, không để trái chạm nhau", "Bao trái từ sớm", "Ngắt trái bị hại đem huỷ"],
    treat: ["Phun lúc trái còn non, trước khi bao"],
    actives: ["Emamectin benzoate", "Chlorantraniliprole"],
    spray: true,
  },
  {
    key: "thoi-trai-mit",
    crop: "mit",
    icon: "🍄",
    name: "Thối trái",
    kind: "benh",
    aka: ["thối trái", "nấm trái", "trái đen"],
    fromDay: 0,
    toDay: 150,
    when: "Mùa mưa, vườn rậm, ẩm.",
    signs: ["Đốm nâu đen trên trái, lan nhanh, có lớp nấm trắng hoặc xám", "Trái non rụng nhiều"],
    prevent: ["Tỉa cành thông thoáng, mương vườn thoát nước", "Nhặt trái bệnh, trái rụng đem huỷ"],
    treat: ["Phun thuốc trừ nấm lên trái và cành mang trái"],
    actives: ["Metalaxyl", "Fosetyl-aluminium"],
    spray: true,
  },
  {
    key: "rep-sap-mit",
    crop: "mit",
    icon: "🐞",
    name: "Rệp sáp",
    kind: "sau",
    aka: ["rệp", "rệp sáp", "rầy mềm"],
    fromDay: 0,
    toDay: 150,
    when: "Mùa khô; đi kèm kiến.",
    signs: ["Đám rệp phủ sáp trắng ở cuống và trái", "Có kiến bò nhiều, bồ hóng đen"],
    prevent: ["Diệt ổ kiến quanh gốc", "Tỉa cành cho thoáng"],
    treat: ["Xịt nước mạnh cho rệp rớt", "Phun dầu khoáng, phun kỹ chỗ có rệp"],
    actives: ["Dầu khoáng", "Buprofezin"],
    spray: true,
  },
];

export const pestsOf = (crop: string) => PESTS.filter((p) => p.crop === crop);
export const findPest = (crop: string, key: string) => PESTS.find((p) => p.crop === crop && p.key === key);

/** Sâu bệnh cần để ý ở ngày thứ `day` của thửa (kể cả 5 ngày sắp tới). */
export function pestsNow(crop: string, day: number) {
  return pestsOf(crop).filter((p) => day >= p.fromDay - 5 && day <= p.toDay);
}

/** Tìm theo tên, tên gọi khác (không phân biệt dấu). */
export function searchPests(q: string) {
  const n = norm(q);
  if (!n) return [];
  return PESTS.filter((p) => [p.name, ...(p.aka ?? [])].some((s) => norm(s).includes(n)));
}

export function norm(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

/** Lời nhắc an toàn khi dùng thuốc BVTV, hiện ở mọi trang có nhắc thuốc. */
export const SAFETY = [
  "4 đúng: đúng thuốc, đúng lúc, đúng liều, đúng cách",
  "Đọc kỹ nhãn, mua ở đại lý có giấy phép",
  "Đeo khẩu trang, găng tay, áo dài tay khi phun",
  "Đủ thời gian cách ly ghi trên nhãn mới thu hoạch",
];
