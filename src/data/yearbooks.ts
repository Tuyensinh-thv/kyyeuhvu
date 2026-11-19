export type YearbookCategory = 'heritage' | 'graduation' | 'faculty';

export interface YearbookChapter {
  index: string;
  title: string;
  kicker: string;
  lead: string;
  body: string[];
  quote?: {
    text: string;
    author: string;
    role: string;
  };
  highlights?: { label: string; value: string }[];
}

export interface HonoreeEntry {
  stt: string;
  name: string;
  classCode: string;
  major: string;
  achievement: string;
}

export interface YearbookItem {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  year: string;
  category: YearbookCategory;
  categoryLabel: string;
  faculty: string;
  pageCount: number;
  coverImage: string;
  secondaryImage: string;
  hasDesignedCover?: boolean;
  spineColor: string;
  coverTint: string;
  accentColor: string;
  textColor: string;
  summary: string;
  editorNote: string;
  chapters: YearbookChapter[];
  honorees: HonoreeEntry[];
  customPdfBytes?: Uint8Array;
  customFileName?: string;
  pdfUrl?: string;
  isCustom?: boolean;
}

export const YEARBOOKS: YearbookItem[] = [
  {
    id: 'hvu-20-years',
    code: 'HVU-KY-2023-20N',
    title: 'Kỷ Yếu 20 Năm Đào Tạo Đại Học (2003 – 2023)',
    shortTitle: 'Kỷ Yếu 20 Năm Đào Tạo HVU',
    subtitle: 'Kỷ yếu chặng đường 20 năm xây dựng và phát triển Trường Đại học Hùng Vương (29/4/2003 – 29/4/2023)',
    year: '2023',
    category: 'heritage',
    categoryLabel: 'Kỷ niệm & Truyền thống',
    faculty: 'Ban Giám hiệu & Nhà xuất bản Tri thức',
    pageCount: 10,
    coverImage: '/assets/aistudio/image_b0f305f9.png',
    secondaryImage: '/assets/aistudio/image_d9f677da.png',
    hasDesignedCover: true,
    spineColor: '#0E4C78',
    coverTint: '#0B3E63',
    accentColor: '#E5B965',
    textColor: '#FFFDF8',
    summary:
      'Ấn phẩm kỷ niệm 20 năm thành lập Trường Đại học Hùng Vương (2003–2023), tổng kết những thành tựu nổi bật trong đào tạo đại học, nghiên cứu khoa học và hội nhập quốc tế.',
    editorNote:
      'Hai mươi năm mang tên Hùng Vương là hai thập kỷ đoàn kết, đổi mới sáng tạo và khẳng định vị thế trường đại học công lập trọng điểm trên quê hương Đất Tổ.',
    chapters: [
      {
        index: '01',
        title: 'Hai thập kỷ vươn mình từ Đất Tổ',
        kicker: 'CHƯƠNG I · DẤU MỐC 2003 – 2023',
        lead: 'Từ Quyết định số 81/2003/QĐ-TTg ngày 29/4/2003 của Thủ tướng Chính phủ đến cơ sở đào tạo đa ngành hiện đại tại Việt Trì.',
        body: [
          'Hai mươi năm đào tạo trình độ đại học đã chứng kiến bước trưởng thành vượt bậc về quy mô ngành nghề, chất lượng đội ngũ giảng viên và cơ sở vật chất khang trang.',
          'Tòa nhà điều hành 15 tầng cùng quảng trường trung tâm trở thành biểu tượng tri thức năng động của tỉnh Phú Thọ và vùng Trung du miền núi phía Bắc.'
        ],
        quote: {
          text: 'Mỗi trang kỷ yếu là lời tri ân sâu sắc gửi tới các thế hệ lãnh đạo, giảng viên, viên chức và hàng vạn sinh viên đã vun đắp nên thương hiệu HVU.',
          author: 'Hội đồng Biên tập Kỷ yếu',
          role: 'Trường Đại học Hùng Vương'
        },
        highlights: [
          { label: 'Thành lập Đại học', value: '29/04/2003' },
          { label: 'Ngành đào tạo ĐH & SĐH', value: '35+ ngành' },
          { label: 'Tỷ lệ có việc làm', value: '94,6%' },
          { label: 'Đối tác quốc tế', value: '42 đơn vị' }
        ]
      },
      {
        index: '02',
        title: 'Khát vọng đại học thông minh',
        kicker: 'CHƯƠNG II · TẦM NHÌN PHÁT TRIỂN',
        lead: 'Đẩy mạnh chuyển đổi số, gắn kết chặt chẽ đào tạo với thực tiễn doanh nghiệp và phục vụ cộng đồng địa phương.',
        body: [
          'Nhà trường tập trung đầu tư phòng thí nghiệm chuẩn quốc gia, trung tâm học liệu số và hệ sinh thái khởi nghiệp đổi mới sáng tạo cho sinh viên.',
          'Các chương trình hợp tác đào tạo với Nhật Bản, Hàn Quốc, Trung Quốc mở rộng cánh cửa hội nhập toàn cầu cho thế hệ trẻ Đất Tổ.'
        ],
        highlights: [
          { label: 'Đề tài NCKH các cấp', value: '180+ đề tài' },
          { label: 'Diện tích khuôn viên', value: '45,8 ha' },
          { label: 'Giảng viên trình độ cao', value: '82%' },
          { label: 'Thế hệ người học', value: '65.000+' }
        ]
      }
    ],
    honorees: [
      { stt: '01', name: 'Nguyễn Minh Hoàng', classCode: 'K20-CNTT', major: 'Công nghệ thông tin', achievement: 'Thủ khoa tốt nghiệp toàn trường' },
      { stt: '02', name: 'Trần Thị Thu Trang', classCode: 'K20-GDTH', major: 'Giáo dục Tiểu học', achievement: 'Sinh viên 5 tốt cấp Trung ương' },
      { stt: '03', name: 'Lê Ngọc Ánh', classCode: 'K20-QTKD', major: 'Quản trị Kinh doanh', achievement: 'Giải Nhất NCKH Sinh viên HVU' },
      { stt: '04', name: 'Phạm Quốc Bảo', classCode: 'K20-NNTQ', major: 'Ngôn ngữ Trung Quốc', achievement: 'Học bổng trao đổi quốc tế' },
      { stt: '05', name: 'Đỗ Hải Yến', classCode: 'K20-KETOAN', major: 'Kế toán Doanh nghiệp', achievement: 'Thủ khoa khối Kinh tế' }
    ]
  },
  {
    id: 'hvu-60-years',
    code: 'HVU-KY-2021-60N',
    title: 'Kỷ Yếu 60 Năm Xây Dựng Và Phát Triển (1961 – 2021)',
    shortTitle: 'Kỷ Yếu 60 Năm ĐH Hùng Vương',
    subtitle: 'Kỷ yếu truyền thống Trường Đại học Hùng Vương nhân kỷ niệm 60 năm ngày thành lập',
    year: '2021',
    category: 'heritage',
    categoryLabel: 'Kỷ niệm & Truyền thống',
    faculty: 'Ban Giám hiệu & Công đoàn Trường',
    pageCount: 10,
    coverImage: '/assets/aistudio/image_d9f677da.png',
    secondaryImage: '/assets/aistudio/image_b0f305f9.png',
    hasDesignedCover: true,
    spineColor: '#196494',
    coverTint: '#144F75',
    accentColor: '#F3D28B',
    textColor: '#FFFDF8',
    summary:
      'Hồi ức 60 năm từ Trường Sư phạm cấp II Phú Thọ (1961) qua các giai đoạn lịch sử gian khó đến khu đô thị đại học xanh, hiện đại bên dòng sông Lô.',
    editorNote:
      'Sáu mươi năm là bản trường ca về tình thầy trò, ý chí vượt khó và trách nhiệm phụng sự sự nghiệp trồng người trên vùng đất cội nguồn dân tộc.',
    chapters: [
      {
        index: '01',
        title: 'Từ mái trường sơ tán năm 1961',
        kicker: 'CHƯƠNG I · TRUYỀN THỐNG VẺ VANG',
        lead: 'Những thế hệ thầy cô giáo đầu tiên đặt nền móng đào tạo đội ngũ nhà giáo cho tỉnh Phú Thọ và cả khu vực Tây Bắc.',
        body: [
          'Ra đời năm 1961 với tên gọi Trường Sư phạm cấp II Phú Thọ, nhà trường đã bền bỉ đào tạo hàng vạn thầy cô giáo cống hiến nơi vùng sâu, vùng xa.',
          'Năm 2003, bước chuyển mình lên bậc đại học đã mở ra kỷ nguyên mới phát triển đa ngành, đa lĩnh vực.'
        ],
        quote: {
          text: 'Dù ở bất kỳ giai đoạn lịch sử nào, ngọn lửa hiếu học và nhân văn của mái trường Hùng Vương vẫn luôn tỏa sáng.',
          author: 'Đại diện Cựu Giáo chức HVU',
          role: 'Hội Cựu giáo chức Trường ĐH Hùng Vương'
        },
        highlights: [
          { label: 'Năm truyền thống', value: '1961' },
          { label: 'Chặng đường lịch sử', value: '60 năm' },
          { label: 'Huân chương cao quý', value: 'Hạng Nhất' },
          { label: 'Cán bộ, nhà giáo', value: '450+ CBGV' }
        ]
      },
      {
        index: '02',
        title: 'Khuôn viên xanh bên đồi trung du',
        kicker: 'CHƯƠNG II · DIỆN MẠO MỚI',
        lead: 'Quảng trường trống đồng trung tâm, giảng đường thông minh và không gian sinh thái hài hòa tại cơ sở Việt Trì.',
        body: [
          'Từ trên cao nhìn xuống, quảng trường mô phỏng mặt trống đồng Đông Sơn nằm giữa thảm cỏ xanh tạo nên nét kiến trúc đặc trưng không thể trộn lẫn.',
          'Các khối nhà học tập, thư viện, nhà thi đấu và ký túc xá được quy hoạch đồng bộ phục vụ hàng ngàn sinh viên nội trú.'
        ],
        highlights: [
          { label: 'Phòng học thông minh', value: '68 phòng' },
          { label: 'Đầu sách thư viện', value: '120.000+' },
          { label: 'Ký túc xá sinh viên', value: '3.000 chỗ' },
          { label: 'Phòng thí nghiệm', value: '32 phòng' }
        ]
      }
    ],
    honorees: [
      { stt: '01', name: 'Tập thể Khoa Sư phạm', classCode: '1961-2021', major: 'Khoa học Giáo dục', achievement: 'Đơn vị truyền thống 60 năm tiêu biểu' },
      { stt: '02', name: 'PGS.TS. Giảng viên cao cấp', classCode: 'HVU-GV', major: 'Nghiên cứu Khoa học', achievement: 'Chủ nhiệm nhiều đề tài cấp Nhà nước' },
      { stt: '03', name: 'Đoàn Thanh niên HVU', classCode: 'DOAN-TN', major: 'Phong trào Sinh viên', achievement: 'Cờ thi đua xuất sắc toàn quốc' },
      { stt: '04', name: 'CLB Nghiên cứu Trẻ', classCode: 'NCKH-SV', major: 'Khoa học Ứng dụng', achievement: '18 giải thưởng Sinh viên NCKH cấp Bộ' }
    ]
  },
  {
    id: 'hvu-k20-grad',
    code: 'HVU-KY-2025-K20',
    title: 'Kỷ Yếu Lễ Tốt Nghiệp Khóa K20',
    shortTitle: 'Khóa K20 · Thanh Xuân Rực Rỡ',
    subtitle: 'Lưu bút ngày ra trường của gần 2.000 tân cử nhân, tân kỹ sư niên khóa 2021 – 2025',
    year: '2025',
    category: 'graduation',
    categoryLabel: 'Khóa tốt nghiệp',
    faculty: 'Toàn khóa K20 Chính quy',
    pageCount: 10,
    coverImage: '/src/assets/images/hvu_cover_graduation_1795048202478.jpg',
    secondaryImage: '/src/assets/images/hvu_cover_innovation_1795048204918.jpg',
    hasDesignedCover: false,
    spineColor: '#1E3250',
    coverTint: '#16263D',
    accentColor: '#E5B965',
    textColor: '#F8FAFC',
    summary:
      'Ghi lại những khoảnh khắc lễ phục trang nghiêm tại quảng trường, tiếng cười dưới hàng cây phượng vĩ và lời tri ân gửi đến thầy cô cùng gia đình.',
    editorNote:
      'Bốn năm đại học tại Việt Trì là hành trình trưởng thành rực rỡ nhất. Dù mai này đi muôn phương, HVU vẫn mãi là mái nhà thứ hai.',
    chapters: [
      {
        index: '01',
        title: 'Mùa hạ trên sân trường Nông Trang',
        kicker: 'CHƯƠNG I · HỒI ỨC GIẢNG ĐƯỜNG',
        lead: 'Những buổi sáng sương giăng qua hồ điều hòa, những giờ thực hành miệt mài và đêm văn nghệ sinh viên rực sáng.',
        body: [
          'Khóa K20 nhập học trong bối cảnh chuyển đổi số mạnh mẽ, vừa thích ứng linh hoạt với phương thức học tập kết hợp, vừa giữ trọn nhiệt huyết tuổi trẻ qua các chiến dịch Mùa hè xanh.',
          'Ngày nhận tấm bằng cử nhân trên tay, từng cái ôm siết chặt và những bức ảnh chụp vội dưới tán bằng lăng tím trở thành ký ức không thể phai mờ.'
        ],
        quote: {
          text: 'Cảm ơn thầy cô đã thắp lên ngọn đuốc đam mê, để chúng em tự tin bước ra biển lớn với hành trang tri thức vững vàng.',
          author: 'Nguyễn Thảo Vy',
          role: 'Đại diện Tân cử nhân Khóa K20'
        },
        highlights: [
          { label: 'Tân cử nhân K20', value: '1.940 SV' },
          { label: 'Xếp loại Xuất sắc & Giỏi', value: '38,4%' },
          { label: 'Hoạt động tình nguyện', value: '24 chiến dịch' },
          { label: 'Câu lạc bộ sinh viên', value: '18 CLB' }
        ]
      },
      {
        index: '02',
        title: 'Bảng vàng danh dự Khóa K20',
        kicker: 'CHƯƠNG II · GƯƠNG MẶT TIÊU BIỂU',
        lead: 'Vinh danh những sinh viên xuất sắc trong học tập, rèn luyện và đóng góp tích cực cho phong trào Đoàn – Hội.',
        body: [
          'Nhiều sinh viên K20 đã đạt giải cao tại các kỳ thi Olympic Toán học, Tin học sinh viên toàn quốc, giải thưởng Sao Tháng Giêng và các cuộc thi khởi nghiệp sáng tạo.',
          'Thành công của Khóa K20 tiếp tục khẳng định chất lượng đào tạo gắn liền thực tiễn doanh nghiệp và địa phương của Trường Đại học Hùng Vương.'
        ],
        highlights: [
          { label: 'Sinh viên 5 tốt cấp tỉnh', value: '46 SV' },
          { label: 'Học bổng doanh nghiệp', value: '125 suất' },
          { label: 'Công trình NCKH SV', value: '92 công trình' },
          { label: 'Khởi nghiệp đổi mới', value: '14 dự án' }
        ]
      }
    ],
    honorees: [
      { stt: '01', name: 'Bùi Đức Mạnh', classCode: 'K20-KTPM', major: 'Kỹ thuật Phần mềm', achievement: 'Giải Nhì Olympic Tin học SV' },
      { stt: '02', name: 'Hoàng Ngọc Mai', classCode: 'K20-SPNV', major: 'Sư phạm Ngữ văn', achievement: 'Giải Nhất Nghiệp vụ Sư phạm' },
      { stt: '03', name: 'Vũ Quang Huy', classCode: 'K20-CNSH', major: 'Công nghệ Sinh học', achievement: 'Công bố bài báo khoa học quốc tế' },
      { stt: '04', name: 'Nguyễn Thị Lan Anh', classCode: 'K20-NNA', major: 'Ngôn ngữ Anh', achievement: 'Sao Tháng Giêng cấp Trung ương' },
      { stt: '05', name: 'Đặng Tuấn Kiệt', classCode: 'K20-TDTT', major: 'Giáo dục Thể chất', achievement: 'Huy chương Vàng Hội thao SV' }
    ]
  },
  {
    id: 'hvu-campus-2024',
    code: 'HVU-KY-2024-KT',
    title: 'Kiến Trúc & Nhịp Sống Giảng Đường',
    shortTitle: 'Nhịp Sống Giảng Đường',
    subtitle: 'Tập ảnh kiến trúc, thư viện trung tâm và đời sống học thuật Trường Đại học Hùng Vương',
    year: '2024',
    category: 'heritage',
    categoryLabel: 'Kỷ niệm & Truyền thống',
    faculty: 'Trung tâm Thông tin – Thư viện',
    pageCount: 10,
    coverImage: '/src/assets/images/hvu_cover_campus_1795048203287.jpg',
    secondaryImage: '/src/assets/images/hvu_cover_culture_1795048204458.jpg',
    hasDesignedCover: false,
    spineColor: '#254738',
    coverTint: '#1B362A',
    accentColor: '#D6B167',
    textColor: '#F4F7F5',
    summary:
      'Khám phá vẻ đẹp giao hòa giữa kiến trúc hiện đại mang hồn cốt văn hóa Hùng Vương với cảnh quan hồ nước, thảm xanh và không gian tự học suốt bốn mùa.',
    editorNote:
      'Một ngôi trường đẹp không chỉ nằm ở những tòa nhà cao tầng mà còn ở ánh đèn thư viện mỗi mùa thi và nụ cười chào nhau dọc hành lang.',
    chapters: [
      {
        index: '01',
        title: 'Dáng hình học đường bên dòng sông Lô',
        kicker: 'CHƯƠNG I · KHÔNG GIAN KIẾN TRÚC',
        lead: 'Từng khối nhà hành chính, giảng đường và hội trường lớn được quy hoạch hài hòa với khí hậu trung du.',
        body: [
          'Khuôn viên chính tại phường Nông Trang, thành phố Việt Trì sở hữu hệ thống cây xanh cổ thụ, quảng trường trung tâm và nhà điều hành thiết kế mở.',
          'Ánh nắng sớm phản chiếu trên mặt hồ tạo nên bức tranh thanh bình, nơi sinh viên thường tụ họp ôn bài, thảo luận nhóm và ghi dấu những bức ảnh thanh xuân.'
        ],
        quote: {
          text: 'Kiến trúc mở của thư viện trung tâm khuyến khích đối thoại học thuật tự do và nuôi dưỡng thói quen đọc suốt đời.',
          author: 'ThS. Phạm Văn Tuấn',
          role: 'Giám đốc Trung tâm Thư viện HVU'
        },
        highlights: [
          { label: 'Đầu sách thư viện', value: '120.000+' },
          { label: 'Phòng học thông minh', value: '68 phòng' },
          { label: 'Chỗ ngồi tự học', value: '1.200 chỗ' },
          { label: 'Cơ sở dữ liệu số', value: '28 nguồn' }
        ]
      },
      {
        index: '02',
        title: 'Bốn mùa ký ức HVU',
        kicker: 'CHƯƠNG II · KÝ ỨC BỐN MÙA',
        lead: 'Mùa xuân hoa ban nở trắng lối đi, mùa hạ ve ngân, mùa thu tựu trường rộn ràng và mùa đông ấm áp tình đồng hương.',
        body: [
          'Mỗi mùa đi qua đều để lại một lớp trầm tích kỷ niệm trong lòng người học, biến quãng đời sinh viên thành tài sản tinh thần vô giá.',
          'Cuốn kỷ yếu tập hợp hơn 120 góc máy chọn lọc của câu lạc bộ Nhiếp ảnh Sinh viên HVU suốt ba năm học.'
        ],
        highlights: [
          { label: 'Tác phẩm ảnh lưu trữ', value: '120 bức' },
          { label: 'Phòng thí nghiệm chuẩn', value: '32 phòng' },
          { label: 'Ký túc xá sinh viên', value: '3.000 chỗ' },
          { label: 'Sân vận động & nhà thi đấu', value: '2 khu' }
        ]
      }
    ],
    honorees: [
      { stt: '01', name: 'CLB Nhiếp ảnh Trẻ HVU', classCode: 'DOAN-HOI', major: 'Truyền thông Sinh viên', achievement: 'Thực hiện bộ ảnh 4 mùa giảng đường' },
      { stt: '02', name: 'Nguyễn Quang Vinh', classCode: 'K19-TT', major: 'Công tác Xã hội', achievement: 'Giải Nhất ảnh "Nét đẹp HVU"' },
      { stt: '03', name: 'Trần Minh Thư', classCode: 'K21-DL', major: 'Du lịch', achievement: 'Đại sứ Văn hóa Đọc năm 2024' },
      { stt: '04', name: 'Lê Hoàng Nam', classCode: 'K20-CNTT', major: 'Công nghệ thông tin', achievement: 'Xây dựng bản đồ số khuôn viên' }
    ]
  },
  {
    id: 'hvu-humanities-2024',
    code: 'HVU-KY-2024-SP',
    title: 'Khoa Khoa Học Xã Hội & Nhân Văn',
    shortTitle: 'Hành Trình Nhân Văn & Sư Phạm',
    subtitle: 'Kỷ yếu truyền thống đào tạo nhà giáo, nghiên cứu văn hóa Đất Tổ và nghệ thuật sư phạm',
    year: '2024',
    category: 'faculty',
    categoryLabel: 'Khoa & Nghiên cứu',
    faculty: 'Khoa Khoa học Xã hội & Nhân văn',
    pageCount: 10,
    coverImage: '/src/assets/images/hvu_cover_culture_1795048204458.jpg',
    secondaryImage: '/src/assets/images/hvu_cover_heritage_1795048202508.jpg',
    hasDesignedCover: false,
    spineColor: '#5C4028',
    coverTint: '#47301D',
    accentColor: '#D5AE69',
    textColor: '#FAF5EC',
    summary:
      'Tôn vinh những thế hệ giảng viên và sinh viên sư phạm, lịch sử, văn học, du lịch gắn bó mật thiết với di sản Hát Xoan và Tín ngưỡng thờ cúng Hùng Vương.',
    editorNote:
      'Gieo chữ trên vùng đất cội nguồn đòi hỏi không chỉ tri thức uyên bác mà còn tấm lòng bao dung và niềm tự hào văn hóa dân tộc.',
    chapters: [
      {
        index: '01',
        title: 'Người gieo mầm tri thức vùng trung du',
        kicker: 'CHƯƠNG I · TRUYỀN THỐNG SƯ PHẠM',
        lead: 'Hơn sáu thập kỷ bền bỉ đào tạo đội ngũ nhà giáo tâm huyết cho tỉnh Phú Thọ và các tỉnh miền núi phía Bắc.',
        body: [
          'Những chuyến thực tập sư phạm tại các trường vùng cao Tân Sơn, Thanh Sơn, Yên Lập luôn là trải nghiệm chạm đến trái tim của mỗi sinh viên.',
          'Nhiều cựu sinh viên nay đã trở thành Nhà giáo Ưu tú, Hiệu trưởng các trường phổ thông trọng điểm và nhà nghiên cứu văn hóa uy tín.'
        ],
        quote: {
          text: 'Nghề giáo không chỉ truyền đạt kiến thức mà là nghệ thuật đánh thức niềm tin và nhân cách trong mỗi học trò.',
          author: 'PGS.TS. Giảng viên cao cấp',
          role: 'Khoa Khoa học Xã hội & Nhân văn'
        },
        highlights: [
          { label: 'Chuyên ngành nhân văn', value: '09 ngành' },
          { label: 'Đề tài Di sản Đất Tổ', value: '48 công trình' },
          { label: 'Trường thực tập kết nối', value: '75 trường' },
          { label: 'Cựu SV là nhà giáo giỏi', value: '3.200+' }
        ]
      },
      {
        index: '02',
        title: 'Bảo tồn di sản Hát Xoan trong học đường',
        kicker: 'CHƯƠNG II · BẢN SẮC VĂN HÓA',
        lead: 'Đưa di sản văn hóa phi vật thể đại diện của nhân loại vào chương trình ngoại khóa và nghiên cứu chuyên sâu.',
        body: [
          'Sinh viên khoa không chỉ nghiên cứu tư liệu Hán Nôm, dân ca Phú Thọ mà còn trực tiếp biểu diễn, quảng bá văn hóa Đất Tổ tới bạn bè quốc tế.',
          'Các hội thảo khoa học thường niên là diễn đàn kết nối giữa nghệ nhân dân gian với giới học giả trẻ.'
        ],
        highlights: [
          { label: 'CLB Hát Xoan SV', value: '120 thành viên' },
          { label: 'Tọa đàm học thuật', value: '16 kỳ/năm' },
          { label: 'Ấn phẩm chuyên khảo', value: '24 đầu sách' },
          { label: 'Giải thưởng Văn nghệ', value: '19 huy chương' }
        ]
      }
    ],
    honorees: [
      { stt: '01', name: 'Nguyễn Ngọc Bích', classCode: 'K19-SPV', major: 'Sư phạm Ngữ văn', achievement: 'Giải Nhất Nghiệp vụ Sư phạm Toàn quốc' },
      { stt: '02', name: 'Hà Văn Cường', classCode: 'K19-SPLS', major: 'Sư phạm Lịch sử', achievement: 'Nghiên cứu xuất sắc về Di tích Hùng Vương' },
      { stt: '03', name: 'Phạm Thùy Linh', classCode: 'K20-VHDL', major: 'Việt Nam học', achievement: 'Hướng dẫn viên Di sản tiêu biểu' },
      { stt: '04', name: 'Lý Thị Mai Hương', classCode: 'K20-GDCD', major: 'Giáo dục Công dân', achievement: 'Học bổng Khuyến học Đất Tổ' }
    ]
  },
  {
    id: 'hvu-innovation-2025',
    code: 'HVU-KY-2025-KH',
    title: 'Khoa Học Công Nghệ & Khởi Nghiệp Trẻ',
    shortTitle: 'Sáng Tạo & Khởi Nghiệp HVU',
    subtitle: 'Tuyển tập công trình nghiên cứu khoa học sinh viên và giải pháp chuyển đổi số 2022 – 2025',
    year: '2025',
    category: 'faculty',
    categoryLabel: 'Khoa & Nghiên cứu',
    faculty: 'Khoa Kỹ thuật Công nghệ & Kinh tế',
    pageCount: 10,
    coverImage: '/src/assets/images/hvu_cover_innovation_1795048204918.jpg',
    secondaryImage: '/src/assets/images/hvu_cover_graduation_1795048202478.jpg',
    hasDesignedCover: false,
    spineColor: '#2E3B4E',
    coverTint: '#222C3B',
    accentColor: '#D9A75A',
    textColor: '#F1F5F9',
    summary:
      'Tổng hợp các sản phẩm phần mềm, mô hình nông nghiệp thông minh, chế biến dược liệu trung du và dự án kinh doanh số do sinh viên HVU chủ trì.',
    editorNote:
      'Trong kỷ nguyên trí tuệ nhân tạo, sinh viên Hùng Vương chủ động làm chủ công nghệ để giải quyết bài toán thực tiễn ngay tại quê hương.',
    chapters: [
      {
        index: '01',
        title: 'Phòng thí nghiệm sáng tạo và chuyển đổi số',
        kicker: 'CHƯƠNG I · NGHIÊN CỨU ỨNG DỤNG',
        lead: 'Từ những ý tưởng đầu tiên trên bảng trắng đến sản phẩm công nghệ phục vụ quản trị đô thị và nông nghiệp Phú Thọ.',
        body: [
          'Nhóm nghiên cứu trẻ khoa Kỹ thuật Công nghệ đã phát triển thành công hệ thống IoT giám sát vi khí hậu vùng chè, ứng dụng truy xuất nguồn gốc nông sản OCOP.',
          'Song hành cùng đó, sinh viên khối Kinh tế – Quản trị xây dựng các chiến dịch thương mại điện tử đưa đặc sản trung du vươn ra thị trường cả nước.'
        ],
        quote: {
          text: 'Nghiên cứu khoa học sinh viên là chiếc chìa khóa rèn luyện tư duy phản biện và bản lĩnh nghề nghiệp thực chiến.',
          author: 'TS. Nguyễn Tiến Dũng',
          role: 'Phụ trách Câu lạc bộ Khởi nghiệp HVU'
        },
        highlights: [
          { label: 'Dự án khởi nghiệp', value: '36 dự án' },
          { label: 'Giải thưởng SV NCKH', value: '18 giải cấp Bộ' },
          { label: 'Doanh nghiệp đồng hành', value: '50+ đối tác' },
          { label: 'Sản phẩm chuyển giao', value: '12 giải pháp' }
        ]
      },
      {
        index: '02',
        title: 'Kết nối doanh nghiệp – Vững bước tương lai',
        kicker: 'CHƯƠNG II · HỆ SINH THÁI VIỆC LÀM',
        lead: 'Ngày hội việc làm HVU thường niên kết nối trực tiếp hàng ngàn sinh viên với các tập đoàn công nghệ và ngân hàng lớn.',
        body: [
          'Mô hình đào tạo 3+1 giúp sinh viên được trải nghiệm môi trường doanh nghiệp ngay từ năm thứ ba, rút ngắn khoảng cách từ giảng đường tới thực tiễn.',
          'Nhiều cựu sinh viên đã trở thành kỹ sư trưởng, chuyên viên phân tích dữ liệu và chủ doanh nghiệp trẻ năng động.'
        ],
        highlights: [
          { label: 'Kỳ thực tập hưởng lương', value: '100% SV' },
          { label: 'Hội thảo công nghệ', value: '22 sự kiện' },
          { label: 'Mentor doanh nghiệp', value: '40 chuyên gia' },
          { label: 'Tỷ lệ đúng chuyên ngành', value: '89,2%' }
        ]
      }
    ],
    honorees: [
      { stt: '01', name: 'Nhóm HVU AgriTech', classCode: 'K20-CNTT', major: 'Công nghệ thông tin', achievement: 'Giải Nhất Khởi nghiệp Đổi mới sáng tạo' },
      { stt: '02', name: 'Trần Văn Nam', classCode: 'K20-DT', major: 'Kỹ thuật Điện', achievement: 'Mô hình tự động hóa nhà kính đạt giải Ba' },
      { stt: '03', name: 'Nguyễn Thu Hà', classCode: 'K21-TCNH', major: 'Tài chính Ngân hàng', achievement: 'Giải Nhì Ý tưởng Kinh doanh số' },
      { stt: '04', name: 'Vũ Minh Đức', classCode: 'K19-CNTT', major: 'Công nghệ thông tin', achievement: 'Á quân Hackathon Miền Bắc' }
    ]
  }
];
