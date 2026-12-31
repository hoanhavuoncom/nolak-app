import type { NolakCopyBundle } from './nolakCopy.types';

export const NOLAK_COPY: NolakCopyBundle = {
  brand: {
    name: 'NOLAK',
    endorsedByLabel: 'by Nông Lạc',
    legalEntityFullName: 'Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc',
    legalEntityUrl: 'https://nonglac.vn',
    legalEntityDomainLabel: 'nonglac.vn',
    domain: 'nolak.vn',
    zeroUploadBadge: 'Xử lý ngay trên máy — không gửi lên mạng',
    shareZaloLabel: 'Chia sẻ Zalo',
    shareCopiedToast: 'Đã sao chép liên kết. Bạn có thể dán gửi ngay qua Zalo hoặc email.',
  },
  hero: {
    eyebrow: 'Bộ tiện ích văn phòng chạy ngay trên máy bạn',
    headline: 'Chốt bảng Excel và gom hóa đơn nhanh, về đúng giờ mà không lo lộ số liệu',
    subheadline:
      'Mọi thao tác đối chiếu tên lệch dấu, kiểm tra cột tiền và xếp hóa đơn A4 trình ký đều chạy trực tiếp trong trình duyệt. Không tải file lên máy chủ, đóng tab là sạch bộ nhớ.',
    primaryCta: 'Mở NOLAK Sheet',
    secondaryCta: 'Mở NOLAK Bill',
    trustPillars: [
      {
        title: '100% trên máy bạn',
        desc: 'File bảng tính và ảnh hóa đơn chỉ nằm trên thiết bị đang dùng, không gửi đi đâu cả.',
      },
      {
        title: 'Đóng tab sạch dữ liệu',
        desc: 'Không lưu lịch sử, không cần tạo tài khoản. Đóng cửa sổ trình duyệt là xóa sạch bộ nhớ tạm.',
      },
      {
        title: 'Chuẩn in trình ký Việt Nam',
        desc: 'Tự chừa lề trái 20mm đóng gáy, font tiếng Việt sắc nét và cộng sẵn tổng tiền VNĐ.',
      },
    ],
  },
  productCards: [
    {
      id: 'sheet',
      name: 'NOLAK Sheet',
      shortName: 'Sheet',
      tagline: 'Khớp 2 file Excel lệch chuẩn',
      description:
        'Ghép nhanh bảng lương, danh sách khách hàng hay công nợ dù tên bị gõ không dấu, dư khoảng trắng hoặc đảo thứ tự họ tên.',
      accentHex: '#10B981',
      badgeTextHex: '#065F46',
      badgeBgHex: '#ECFDF5',
      status: 'active',
      ctaLabel: 'Dùng NOLAK Sheet',
      highlights: [
        'Tự phân loại dòng khớp chính xác, gần đúng và dòng lệch',
        'Cảnh báo ngay ô tiền bị bỏ trống hoặc gõ lẫn chữ',
        'Lọc nhanh dòng cần rà lại và tải bảng kết quả sạch sẽ',
      ],
    },
    {
      id: 'bill',
      name: 'NOLAK Bill',
      shortName: 'Bill',
      tagline: 'Gom ảnh hóa đơn A4 trình ký',
      description:
        'Thả hàng loạt ảnh biên lai từ Zalo hoặc máy ảnh, tự sắp lưới trên khổ A4 có lề đóng gáy 20mm và xuất file PDF gọn gàng.',
      accentHex: '#2563EB',
      badgeTextHex: '#1E3A8A',
      badgeBgHex: '#EFF6FF',
      status: 'active',
      ctaLabel: 'Dùng NOLAK Bill',
      highlights: [
        'Lề trái 20mm chuẩn đóng gáy hồ sơ kế toán nội bộ',
        'Không đóng dấu chéo đè lên ảnh chứng từ gốc',
        'Tự cộng tổng tiền VNĐ (ví dụ: 14.250.000\u00A0₫) kèm khối ký duyệt',
      ],
    },
    {
      id: 'text',
      name: 'NOLAK Text',
      shortName: 'Text',
      tagline: 'Chuẩn hóa văn bản & tách cột',
      description:
        'Làm sạch danh sách địa chỉ, họ tên viết hoa lộn xộn, tách số điện thoại và mã đơn hàng từ tin nhắn sao chép vội.',
      accentHex: '#7C3AED',
      badgeTextHex: '#4C1D95',
      badgeBgHex: '#F5F3FF',
      status: 'coming_soon',
      ctaLabel: 'Sắp ra mắt',
      highlights: [
        'Gọn khoảng trắng thừa, xuống dòng lỗi và ký tự lạ',
        'Chuẩn hóa kiểu chữ Họ và Tên chỉ trong một lần bấm',
        'Giữ nguyên quy tắc không gửi nội dung ra ngoài máy',
      ],
    },
    {
      id: 'tax',
      name: 'NOLAK Tax',
      shortName: 'Tax',
      tagline: 'Rà soát MST & chứng từ thuế',
      description:
        'Kiểm tra nhanh cấu trúc mã số thuế, gom bảng kê từ file hóa đơn điện tử và đối chiếu sai lệch trước khi nộp tờ khai.',
      accentHex: '#D97706',
      badgeTextHex: '#78350F',
      badgeBgHex: '#FFFBEB',
      status: 'coming_soon',
      ctaLabel: 'Sắp ra mắt',
      highlights: [
        'Nhắc sớm dòng thiếu mã số thuế hoặc sai định dạng cơ bản',
        'Tổng hợp nhanh danh sách hóa đơn đầu vào cần kiểm tra',
        'Thiết kế dành riêng cho kỳ quyết toán của kế toán Việt Nam',
      ],
    },
  ],
  guides: {
    sheetTitle: 'Hướng dẫn đối chiếu Excel với NOLAK Sheet',
    sheetCaption: 'Ba bước ngắn gọn, không gửi file lên mạng — dễ kiểm chứng ngay trên máy.',
    sheetSteps: [
      {
        step: '01',
        title: 'Chọn 2 bảng tính trên máy',
        detail:
          'Kéo thả bảng gốc và bảng cần đối chiếu (chẳng hạn file lương và sao kê ngân hàng). Chọn cột tên để ghép và cột số tiền cần so sánh.',
      },
      {
        step: '02',
        title: 'Khớp tên lệch dấu & đảo chữ',
        detail:
          'Công cụ tự gom các dòng khớp chính xác (xanh), tên gần đúng bị lệch dấu hoặc đảo chữ (vàng) và dòng lệch hoặc thiếu dữ liệu (đỏ).',
      },
      {
        step: '03',
        title: 'Lọc dòng lệch & tải kết quả',
        detail:
          'Bạn chỉ cần duyệt lại các dòng màu vàng và đỏ, sau đó bấm tải file bảng tính kết quả về máy để chốt số.',
      },
    ],
    billTitle: 'Hướng dẫn gom hóa đơn A4 với NOLAK Bill',
    billCaption: 'Chừa sẵn lề đóng gáy 20mm, giữ sạch ảnh gốc và xuất file PDF trình ký ngay.',
    billSteps: [
      {
        step: '01',
        title: 'Thả ảnh hóa đơn JPG/PNG',
        detail:
          'Kéo thả các ảnh biên lai, phiếu thu hoặc hóa đơn đã lưu về máy. Nhập nhanh nội dung và số tiền cho từng chứng từ nếu cần cộng bảng tổng.',
      },
      {
        step: '02',
        title: 'Tự xếp lưới A4 (lề 20mm)',
        detail:
          'Chọn kiểu bố cục 1, 2 hoặc 4 chứng từ mỗi trang. Khổ giấy A4 tự chừa lề trái 20mm để bấm ghim hoặc kẹp còng không che mất chữ.',
      },
      {
        step: '03',
        title: 'Xuất PDF trình ký & cộng VNĐ',
        detail:
          'Tải về bản in PDF sẵn khối chữ ký, tổng tiền định dạng VNĐ rõ ràng (ví dụ: 14.250.000\u00A0₫) và chân trang gọn 10mm.',
      },
    ],
  },
  sheetMicrocopy: {
    idleHeadline: 'Kéo thả 2 bảng tính cần đối chiếu',
    idleDropHint: 'Kéo thả file vào đây — xử lý ngay trên máy bạn, không gửi lên mạng',
    idlePrivacyNote: 'Mọi dòng dữ liệu chỉ nằm trong trình duyệt. Đóng tab là xóa sạch bộ nhớ.',
    processingLabel: 'Đang so khớp {total} dòng và gom tên bị lệch dấu, đảo chữ...',
    errorTitle: 'Cần xem lại một vài chỗ trong bảng tính',
    errorActionLabel: 'Bấm để nhảy tới dòng cần sửa',
    errorExamples: {
      corruptFile:
        'Chưa mở được file bảng tính này. Bạn thử mở lại bằng Excel, lưu thành file mới rồi chọn lại nhé.',
      emptyData:
        'Chưa thấy dòng dữ liệu nào trong bảng tính. Hãy kiểm tra lại xem bạn đã chọn đúng trang bảng chưa.',
      amountIssueTemplate:
        'Cột "{col}" có {count} ô bỏ trống hoặc chứa chữ. Bấm để nhảy tới dòng cần sửa.',
      missingFile:
        'Cần đủ cả 2 bảng tính để bắt đầu so khớp. Bạn chọn thêm bảng còn lại giúp nhé.',
    },
    doneHeadlineTemplate: 'Xong! Đã khớp {matched}/{total} dòng. Tải file kết quả ngay.',
    doneCtaLabel: 'Tải bảng kết quả',
  },
  billMicrocopy: {
    idleHeadline: 'Kéo thả ảnh hóa đơn để xếp trang A4',
    idleDropHint: 'Kéo thả ảnh hóa đơn vào đây — xử lý ngay trên máy bạn, không gửi lên mạng',
    idlePrivacyNote: 'Ảnh chứng từ ở lại máy bạn, không đóng dấu chéo đè lên hóa đơn gốc.',
    processingLabel: 'Đang xếp lưới A4 chừa lề 20mm và cộng tổng tiền VNĐ...',
    errorTitle: 'Có ảnh chứng từ cần chọn lại',
    errorActionLabel: 'Bấm để xem ảnh cần sửa',
    errorExamples: {
      corruptFile:
        'Ảnh này chưa đọc được hoặc file bị gián đoạn khi tải từ Zalo. Bạn tải lại ảnh rồi thả vào lại nhé.',
      emptyData: 'Hãy thêm ít nhất 1 ảnh hóa đơn trước khi tạo file PDF trình ký.',
      amountIssueTemplate:
        'Có {count} chứng từ có ô số tiền bỏ trống hoặc chứa chữ. Bấm để nhảy tới mục cần sửa.',
      heicUnsupported:
        'Ảnh chụp iPhone định dạng HEIC chưa mở trực tiếp được trên trình duyệt này. Bạn đổi sang JPG hoặc PNG rồi thả vào lại nhé.',
      missingFile: 'Bạn chưa chọn ảnh nào. Kéo thả ảnh hóa đơn JPG hoặc PNG vào khung trên để bắt đầu.',
    },
    doneHeadlineTemplate: 'Xong! Đã xếp {count} hóa đơn trên {pages} trang A4. Tải bản trình ký ngay.',
    doneCtaLabel: 'Tải PDF trình ký',
  },
  faqItems: [
    {
      id: 'privacy-local',
      question: 'File bảng lương và ảnh hóa đơn của công ty tôi có bị gửi lên mạng không?',
      answer:
        'Hoàn toàn không. Mọi bước đọc file bảng tính, so khớp tên, sắp xếp trang A4 và tạo file PDF đều chạy trực tiếp trên máy tính của bạn. Máy chủ không nhận tên file, không nhận nội dung từng ô, không nhận ảnh chứng từ hay bất kỳ con số tiền tệ nào. Khi bạn đóng tab trình duyệt, toàn bộ dữ liệu tạm trong phiên làm việc sẽ tự động được dọn sạch.',
    },
    {
      id: 'verify-network-tab',
      question: 'Tôi muốn tự kiểm chứng là NOLAK không gửi file ra ngoài thì làm cách nào?',
      answer:
        'Rất đơn giản: trước khi thả file, bạn bấm F12 (hoặc chuột phải chọn Kiểm tra), mở thẻ Mạng (Network), sau đó xóa trắng danh sách rồi tiến hành chọn file và xuất kết quả. Bạn sẽ thấy không có yêu cầu nào gửi file bảng tính hay ảnh hóa đơn ra ngoài. Thậm chí sau khi tải trang xong, bạn có thể tạm ngắt Wi-Fi và công cụ vẫn chạy bình thường.',
    },
    {
      id: 'diff-from-vlookup',
      question: 'NOLAK Sheet khác gì so với dùng hàm VLOOKUP hay XLOOKUP trong Excel?',
      answer:
        'Hàm dò tìm trong Excel yêu cầu hai bên phải giống từng dấu tiếng Việt và từng khoảng trắng, chỉ cần một bên viết "Nguyễn Văn An" và bên kia viết "Nguyen Van An" hoặc "An Nguyễn Văn" là báo không tìm thấy. NOLAK Sheet tự xử lý tên lệch dấu, khoảng trắng thừa và đảo chữ, đồng thời tô sẵn 3 màu rõ ràng (khớp chính xác, khớp gần đúng, cần kiểm tra) để bạn rà nhanh thay vì viết công thức dài.',
    },
    {
      id: 'vietnamese-name-matching',
      question: 'Công cụ xử lý tên không dấu, thừa dấu cách hoặc đảo họ tên như thế nào?',
      answer:
        'NOLAK Sheet bỏ qua khác biệt hoa/thường, khoảng trắng dư đầu cuối hoặc giữa các chữ, dấu thanh tiếng Việt khi so sánh tạm, và nhận diện cả trường hợp đảo thứ tự từ trong họ tên. Những dòng khớp hoàn toàn được đánh dấu xanh lá, dòng khớp gần đúng (có khả năng cùng một người nhưng khác cách gõ) được đánh dấu vàng để bạn kiểm tra nhanh bằng mắt trước khi chốt.',
    },
    {
      id: 'iphone-heic',
      question: 'Vì sao ảnh hóa đơn chụp từ iPhone (HEIC) báo chưa đọc được?',
      answer:
        'Một số trình duyệt trên máy tính chưa hỗ trợ giải mã trực tiếp định dạng ảnh HEIC mặc định của iPhone. Cách nhanh nhất là gửi ảnh qua Zalo/email ở chế độ ảnh thường (JPG), hoặc trên iPhone vào Cài đặt → Camera → Định dạng → chọn Tương thích nhất để máy lưu sẵn dạng JPG, sau đó thả vào NOLAK Bill là dùng ngay.',
    },
    {
      id: 'a4-binding-margin',
      question: 'Khổ A4 chừa lề trái 20mm trong NOLAK Bill có lợi gì khi nộp chứng từ?',
      answer:
        'Khi kế toán bấm ghim góc, đóng gáy xoắn hoặc kẹp bìa còng lưu trữ chứng từ 5–10 năm, phần lề hẹp rất dễ đục lỗ xuyên vào số hóa đơn hoặc tổng tiền. NOLAK Bill mặc định chừa lề trái 20mm, lề trên và phải 12mm, giữ sạch bề mặt hóa đơn không đóng dấu chéo đè lên chữ, và chừa riêng vùng chữ ký cách chân trang 20mm để bản in ký duyệt rõ ràng, dễ lưu hồ sơ.',
    },
    {
      id: 'pricing-account',
      question: 'Dùng NOLAK có mất phí hay bắt buộc đăng ký tài khoản không?',
      answer:
        'Hiện tại NOLAK Sheet và NOLAK Bill được cung cấp miễn phí để cộng đồng văn phòng dùng ngay mà không cần đăng ký tài khoản, không phải nhớ mật khẩu hay nhận email tiếp thị. Bạn mở trang là làm việc được luôn.',
    },
    {
      id: 'nong-lac-role',
      question: 'Dòng "by Nông Lạc" ở chân trang có nghĩa là gì?',
      answer:
        'NOLAK là bộ tiện ích văn phòng do Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc (nonglac.vn) phát triển và bảo chứng pháp nhân. Chúng tôi tách riêng thương hiệu NOLAK để tập trung trọn vẹn cho trải nghiệm công sở – bảng tính – hóa đơn, còn tên Nông Lạc đứng phía sau để người dùng yên tâm biết rõ đơn vị chịu trách nhiệm sản phẩm.',
    },
  ],
  privacyPolicy: {
    title: 'Cam kết Bảo mật',
    updatedAt: '31/12/2026',
    summary:
      'NOLAK được thiết kế theo nguyên tắc xử lý trực tiếp trên máy bạn: không nhận, không lưu trữ và không xem được nội dung bảng tính, ảnh hóa đơn hay số liệu tài chính của bạn.',
    endorsementLine:
      'by Nông Lạc — Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc (nonglac.vn)',
    sections: [
      {
        heading: '1. Nguyên tắc dữ liệu ở lại thiết bị của bạn',
        paragraphs: [
          'Toàn bộ thao tác đọc file bảng tính, đối chiếu dòng lệch dấu, kiểm tra cột số tiền, sắp xếp lưới ảnh hóa đơn A4 và tạo file PDF đều thực hiện trực tiếp trong trình duyệt trên thiết bị cá nhân của bạn.',
          'Hệ thống máy chủ của NOLAK không có tính năng nhận tải lên và không lưu bất kỳ bản sao nào của file Excel, ảnh biên lai, danh sách nhân sự, khách hàng, mã số thuế hoặc số tiền giao dịch.',
        ],
      },
      {
        heading: '2. Không phụ thuộc font chữ hay công cụ bên ngoài khi vận hành',
        paragraphs: [
          'Các bộ font hiển thị tiếng Việt và font xuất file PDF trình ký đều được đóng gói sẵn bên trong ứng dụng. Khi bạn làm việc, trình duyệt không cần gửi yêu cầu lấy font từ dịch vụ bên ngoài để hạn chế tối đa mọi kết nối không cần thiết.',
        ],
      },
      {
        heading: '3. Phân tách rõ số liệu thống kê ẩn danh (nếu áp dụng)',
        paragraphs: [
          'Trong trường hợp đơn vị vận hành bật đo lường kỹ thuật tổng quát nhằm cải thiện tốc độ và độ ổn định của công cụ, mọi số liệu thống kê (nếu có) đều tách biệt hoàn toàn với vùng dữ liệu nghiệp vụ bạn mở trên máy.',
        ],
        bullets: [
          'Không bao giờ thu thập tên file bạn chọn.',
          'Không bao giờ thu thập tiêu đề cột, nội dung từng ô, họ tên, số tài khoản hay ảnh hóa đơn.',
          'Không bao giờ thu thập giá trị tiền tệ hoặc mã số thuế có trong chứng từ.',
          'Nếu bật đo lường tổng quát, chỉ ghi nhận chỉ số vận hành vô danh như loại tiện ích được mở hoặc tình trạng tương thích trình duyệt.',
        ],
      },
      {
        heading: '4. Bộ nhớ tạm và xóa sạch khi đóng tab',
        paragraphs: [
          'Trong lúc làm việc, dữ liệu file chỉ tồn tại tạm thời trong bộ nhớ làm việc của tab trình duyệt hiện tại. Khi bạn xuất file xong, các liên kết tải tạm trong trình duyệt sẽ được giải phóng; và ngay khi bạn đóng tab hoặc tải lại trang, toàn bộ dữ liệu làm việc của phiên đó sẽ bị xóa sạch.',
          'NOLAK không yêu cầu đăng nhập và không đồng bộ dữ liệu sang máy khác.',
        ],
      },
      {
        heading: '5. Trách nhiệm bảo vệ thiết bị cá nhân',
        paragraphs: [
          'Vì file kết quả được tải trực tiếp về máy tính của bạn, hãy lưu ý bảo quản thư mục Tải xuống (Downloads), khóa màn hình khi rời chỗ ngồi và xóa các bản sao tạm nếu dùng chung máy tính văn phòng.',
        ],
      },
      {
        heading: '6. Đơn vị bảo chứng pháp nhân và liên hệ',
        paragraphs: [
          'NOLAK (nolak.vn) thuộc hệ sinh thái tiện ích dữ liệu được bảo chứng bởi Nông Lạc — Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc.',
          'Nếu bạn cần trao đổi thêm về cam kết bảo mật hoặc muốn kiểm tra kỹ thuật trước khi giới thiệu NOLAK cho phòng kế toán, vui lòng liên hệ qua trang chủ chính thức nonglac.vn.',
        ],
      },
    ],
  },
  termsOfUse: {
    title: 'Điều khoản Sử dụng',
    updatedAt: '31/12/2026',
    summary:
      'Sử dụng NOLAK đồng nghĩa bạn đồng ý với các quy tắc minh bạch về quyền sở hữu dữ liệu và trách nhiệm rà soát số liệu trước khi ký duyệt chính thức.',
    sections: [
      {
        heading: '1. Phạm vi cung cấp tiện ích',
        paragraphs: [
          'NOLAK cung cấp bộ tiện ích chạy trực tiếp trên trình duyệt nhằm hỗ trợ công việc văn phòng như đối chiếu bảng tính lệch chuẩn (NOLAK Sheet) và gom ảnh hóa đơn ra bản in A4 PDF (NOLAK Bill). Các công cụ mở rộng như NOLAK Text và NOLAK Tax sẽ được cập nhật theo lộ trình.',
        ],
      },
      {
        heading: '2. Quyền sở hữu dữ liệu thuộc 100% về người dùng',
        paragraphs: [
          'Bạn giữ toàn bộ quyền sở hữu và quyền kiểm soát đối với mọi file bảng tính, ảnh hóa đơn, thông tin nhân sự và báo cáo đầu ra được tạo ra khi dùng NOLAK.',
          'Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc không sao chép, không giữ quyền sử dụng, không chia sẻ và không dùng dữ liệu của bạn cho bất kỳ mục đích nào khác.',
        ],
      },
      {
        heading: '3. Trách nhiệm đối soát lại trước khi ký duyệt chính thức',
        paragraphs: [
          'NOLAK là công cụ hỗ trợ tăng tốc thao tác và giảm sót lỗi thủ công, không thay thế bước kiểm tra chuyên môn của kế toán, nhân sự hay người phê duyệt tài chính.',
        ],
        bullets: [
          'Với NOLAK Sheet: vui lòng rà lại các dòng khớp gần đúng (màu vàng), dòng lệch/thiếu dữ liệu (màu đỏ) và đối chiếu tổng số tiền trước khi chốt bảng lương, chi trả hoặc báo cáo.',
          'Với NOLAK Bill: vui lòng kiểm tra lại độ rõ nét của từng ảnh chứng từ, số tiền, tổng cộng VNĐ và thông tin người lập/người duyệt trên bản in PDF trước khi trình ký, chuyển khoản hoặc lưu trữ hồ sơ.',
        ],
      },
      {
        heading: '4. Điều kiện kỹ thuật và giới hạn vận hành',
        paragraphs: [
          'Vì mọi phép tính và xuất bản in chạy ngay trên thiết bị cá nhân, tốc độ xử lý phụ thuộc vào cấu hình máy và phiên bản trình duyệt bạn đang dùng. Với file quá lớn hoặc ảnh gốc dung lượng cao, trình duyệt có thể phản hồi chậm hơn bình thường.',
          'Chúng tôi không chịu trách nhiệm đối với thiệt hại phát sinh nếu người dùng bỏ qua bước đối soát chứng từ cuối cùng, chọn nhầm file đầu vào, hoặc sử dụng thiết bị bị nhiễm phần mềm độc hại.',
        ],
      },
      {
        heading: '5. Cập nhật điều khoản và thông tin chủ quản',
        paragraphs: [
          'Nội dung điều khoản có thể được cập nhật để phản ánh tính năng mới và yêu cầu pháp lý hiện hành, kèm ngày cập nhật ngay đầu trang. Mọi phản hồi vui lòng gửi về Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc qua nonglac.vn.',
        ],
      },
    ],
  },
  aboutContent: {
    title: 'Giới thiệu NOLAK',
    subtitle:
      'Những công cụ nhỏ, gọn và kín tiếng giúp dân văn phòng Việt Nam bớt cảnh tăng ca vì bảng tính lệch và tập hóa đơn rời.',
    endorsementStatement:
      'by Nông Lạc — Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc (nonglac.vn)',
    missionParagraphs: [
      'Mỗi cuối tháng, hàng trăm nghìn kế toán, nhân sự và nhân viên kinh doanh tại Việt Nam lại loay hoay với hai việc quen thuộc: ghép hai file Excel sai dấu tên người và ngồi cắt dán hàng chục ảnh hóa đơn Zalo lên Word để in trình ký.',
      'NOLAK được tạo ra để giải quyết trọn vẹn những nút thắt đó mà không bắt bạn phải đánh đổi quyền riêng tư dữ liệu công ty. Mở trang, thả file, rà nhanh dòng được đánh dấu và tải kết quả về máy — toàn bộ chỉ diễn ra trong trình duyệt của bạn.',
      'NOLAK hoạt động dưới sự bảo chứng pháp nhân của Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc (nonglac.vn). Thương hiệu NOLAK giữ vai trò đại diện cho bộ công cụ công sở – tài chính – dữ liệu tinh gọn, còn Nông Lạc cam kết phía sau về độ tin cậy và trách nhiệm lâu dài.',
    ],
    principles: [
      {
        title: 'An toàn từ thiết kế gốc',
        detail:
          'Không đợi người dùng phải đọc cam kết dài mới yên tâm — công cụ không hề mở đường gửi file bảng tính hay ảnh chứng từ lên máy chủ.',
      },
      {
        title: 'Nói tiếng Việt công sở dễ hiểu',
        detail:
          'Không báo lỗi kiểu máy móc khó đoán. Có chỗ nào cần sửa, công cụ chỉ đúng nguyên nhân bằng lời lẽ ngắn gọn và đưa bạn tới ngay dòng đó.',
      },
      {
        title: 'Sát thực tế quy trình Việt Nam',
        detail:
          'Từ cách khớp họ tên lệch dấu, định dạng tiền VNĐ thẳng cột đến khổ in A4 chừa lề đóng gáy 20mm đều xuất phát từ tập hồ sơ kế toán thật.',
      },
      {
        title: 'Dịu mắt suốt 8 giờ làm việc',
        detail:
          'Bố cục rõ ràng, tương phản cao, số liệu căn thẳng hàng để bạn làm nhanh cuối ngày mà không mỏi mắt.',
      },
    ],
    contactLine:
      'Bảo chứng bởi Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc · nonglac.vn',
  },
};
