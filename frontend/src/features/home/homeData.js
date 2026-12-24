export const STORY_STEPS = [
    {
        id: "brand",
        title: "Giới thiệu thương hiệu",
        desc: "Ảnh bìa, logo và câu chuyện ngắn giúp khách hàng nhớ ngay bạn là ai.",
        items: [],
        showGallery: false
    },
    {
        id: "catalog",
        title: "Sản phẩm và dịch vụ",
        desc: "Khách thấy ngay bạn cung cấp gì mà không cần lướt hàng chục bài đăng cũ.",
        items: [
            { label: "Gội dưỡng sinh thảo mộc", value: "250k" },
            { label: "Chăm sóc da chuyên sâu", value: "350k" },
            { label: "Serum phục hồi da", value: "420k" }
        ],
        showGallery: false
    },
    {
        id: "gallery",
        title: "Thư viện ảnh",
        desc: "Trưng bày không gian cửa hàng, món ăn và thành quả dịch vụ trực quan.",
        items: [],
        showGallery: true
    },
    {
        id: "pricing",
        title: "Bảng giá rõ ràng",
        desc: "Giá minh bạch, rõ thời lượng — giảm tối đa tin nhắn hỏi giá lặp đi lặp lại.",
        items: [
            { label: "Gội dưỡng sinh 60 phút", value: "250.000đ" },
            { label: "Massage cổ vai gáy 45p", value: "300.000đ" }
        ],
        showGallery: false
    },
    {
        id: "contact",
        title: "Liên hệ đầy đủ",
        desc: "Địa chỉ kèm chỉ đường Google Maps, giờ mở cửa, số điện thoại và mạng xã hội.",
        items: [
            { label: "Giờ mở cửa", value: "09:00 – 21:00" },
            { label: "Địa chỉ", value: "Quận 1, TP.HCM" }
        ],
        showGallery: false
    },
    {
        id: "action",
        title: "Hành động một chạm",
        desc: "Đặt lịch dịch vụ, đặt bàn nhà hàng, gọi điện hoặc nhắn Zalo chỉ với một chạm.",
        items: [
            { label: "Đặt lịch ngay", value: "›" },
            { label: "Gọi trực tiếp", value: "›" },
            { label: "Nhắn Zalo", value: "›" }
        ],
        showGallery: false
    }
];

export const INDUSTRY_SAMPLES = [
    {
        key: "spa",
        category: "Spa & Salon",
        accent: "#8fb8a0",
        shopName: "An Nhiên Spa",
        tagline: "Thư giãn giữa lòng phố",
        about: "Không gian yên tĩnh, liệu trình thảo mộc tự nhiên và đội ngũ kỹ thuật viên tận tâm.",
        sectionTitle: "Dịch vụ & Bảng giá",
        items: [
            { name: "Gội dưỡng sinh 60 phút", price: "250.000đ" },
            { name: "Massage cổ vai gáy", price: "300.000đ" },
            { name: "Chăm sóc da cơ bản", price: "350.000đ" }
        ],
        cta: "Đặt lịch dịch vụ",
        summary: "Giới thiệu dịch vụ, bảng giá, hình ảnh không gian và đặt lịch theo khung giờ."
    },
    {
        key: "restaurant",
        category: "Nhà hàng",
        accent: "#d9825b",
        shopName: "Bếp Nhà Mộc",
        tagline: "Cơm nhà, vị cũ",
        about: "Món Việt nấu theo mùa, nguyên liệu tươi mỗi ngày, ấm cúng cho bữa cơm gia đình.",
        sectionTitle: "Thực đơn nổi bật",
        items: [
            { name: "Cá kho tộ niêu đất", price: "145.000đ" },
            { name: "Canh chua cá lóc", price: "120.000đ" },
            { name: "Rau muống xào tỏi", price: "60.000đ" }
        ],
        cta: "Đặt bàn nhà hàng",
        summary: "Trưng bày món ăn, menu theo danh mục, giá và đặt bàn theo số khách."
    },
    {
        key: "cafe",
        category: "Quán cà phê",
        accent: "#c9a25e",
        shopName: "Sớm Mai Café",
        tagline: "Một góc chậm lại",
        about: "Cà phê rang mộc thủ công, bàn gỗ ấm áp và không gian ngập nắng sớm.",
        sectionTitle: "Menu đồ uống",
        items: [
            { name: "Cà phê trứng truyền thống", price: "45.000đ" },
            { name: "Bạc xỉu kem muối", price: "39.000đ" },
            { name: "Trà sen vàng nhãn nhục", price: "45.000đ" }
        ],
        cta: "Xem đường đi & Đặt chỗ",
        summary: "Giới thiệu không gian quán, thực đơn đồ uống, ảnh đẹp và chỉ đường."
    },
    {
        key: "retail",
        category: "Cửa hàng",
        accent: "#7ea8d8",
        shopName: "Gốm Mây Store",
        tagline: "Gốm thủ công cho bàn ăn Việt",
        about: "Chuyên chén đĩa gốm Bát Tràng chọn lọc, đóng gói quà tặng và giao hàng toàn quốc.",
        sectionTitle: "Sản phẩm tiêu biểu",
        items: [
            { name: "Set trà gốm men lam", price: "680.000đ" },
            { name: "Bình hoa gốm mộc cao 24cm", price: "320.000đ" },
            { name: "Bộ 6 chén cơm vẽ tay", price: "290.000đ" }
        ],
        cta: "Nhắn Zalo tư vấn",
        summary: "Trưng bày bộ sưu tập sản phẩm, bảng giá tham khảo, địa chỉ và liên hệ nhanh."
    },
    {
        key: "personal",
        category: "Cá nhân / Personal Brand",
        accent: "#9d83d6",
        shopName: "Minh Anh Studio",
        tagline: "Nhiếp ảnh & Chỉ đạo hình ảnh",
        about: "Chụp chân dung doanh nhân, lookbook thời trang và tư vấn hình ảnh cho thương hiệu nhỏ.",
        sectionTitle: "Gói chụp & Portfolio",
        items: [
            { name: "Gói chân dung cá nhân", price: "Từ 1.200.000đ" },
            { name: "Lookbook thương hiệu", price: "Từ 3.000.000đ" },
            { name: "Tư vấn nhận diện hình ảnh", price: "Liên hệ" }
        ],
        cta: "Liên hệ hợp tác",
        summary: "Portfolio dự án, năng lực cá nhân, mạng xã hội và thông tin kết nối."
    }
];

export const HOW_STEPS = [
    { step: 1, title: "Tạo tài khoản", desc: "Đăng ký nhanh bằng email hoặc tài khoản Google." },
    { step: 2, title: "Tạo trang Bio", desc: "Đặt tên thương hiệu, chọn ngành nghề và đường link riêng." },
    { step: 3, title: "Thiết kế theo thương hiệu", desc: "Thêm ảnh bìa, avatar, thư viện ảnh, dịch vụ hoặc thực đơn." },
    { step: 4, title: "Xuất bản", desc: "Kiểm tra bản xem trước rồi chủ động xuất bản chỉ với một nút bấm." },
    { step: 5, title: "Chia sẻ đường link", desc: "Gắn link lên Facebook, TikTok, Instagram, Zalo hoặc in mã QR." }
];

export const DASHBOARD_DEMO_STORES = {
    "An Nhiên Spa": {
        type: "Spa & Salon",
        tabs: [
            ["Ảnh bìa & Avatar thương hiệu · Đã thiết lập", "Lời giới thiệu & 5 liên kết mạng xã hội · Đã bật", "Địa chỉ, giờ mở cửa 09:00–21:00 · Đang hiển thị"],
            ["Gội đầu dưỡng sinh 60p · 250.000đ", "Massage cổ vai gáy 45p · 300.000đ", "Thư viện 6 ảnh không gian · Đang hiển thị"],
            ["Khách mẫu A · 14:30 hôm nay · Chờ xác nhận", "Khách mẫu B · 17:00 hôm nay · Đã xác nhận"]
        ]
    },
    "Bếp Nhà Mộc": {
        type: "Nhà hàng",
        tabs: [
            ["Ảnh bìa không gian ấm cúng · Đã thiết lập", "Giới thiệu món Việt theo mùa · Đã bật", "Địa chỉ kèm Google Maps & Hotline · Đang hiển thị"],
            ["Danh mục Món chính: Cá kho tộ · 145.000đ", "Danh mục Canh & Rau: Canh chua cá lóc · 120.000đ", "Thư viện 8 ảnh món ăn · Đang hiển thị"],
            ["Đặt bàn 4 người · 19:00 · Đã gán Bàn T04", "Đặt bàn 6 người · 20:00 · Chờ duyệt"]
        ]
    },
    "Sớm Mai Café": {
        type: "Quán cà phê",
        tabs: [
            ["Ảnh bìa góc nắng sớm · Đã thiết lập", "Câu chuyện cà phê rang mộc · Đã bật", "Link Instagram, TikTok, Zalo · Đang hiển thị"],
            ["Cà phê trứng · 45.000đ", "Bạc xỉu kem muối · 39.000đ", "Thư viện 10 ảnh góc check-in · Đang hiển thị"],
            ["Đặt chỗ 2 người · Khu ban công · 09:30", "Đặt chỗ 4 người · Trong nhà · 15:00"]
        ]
    }
};

export const FAQ_ITEMS = [
    {
        q: "LongBio là gì?",
        a: "LongBio là nền tảng giúp cửa hàng, doanh nghiệp nhỏ và cá nhân tự tạo trang Bio chuyên nghiệp để giới thiệu thương hiệu, trưng bày sản phẩm/dịch vụ, menu, hình ảnh, thông tin liên hệ và nhận đặt lịch/đặt bàn chỉ trong một đường link."
    },
    {
        q: "Tôi có cần biết lập trình không?",
        a: "Không. Bạn chỉ cần điền thông tin thương hiệu, chọn ảnh từ thư viện hoặc dùng trình dựng trang kéo thả trực quan là có thể hoàn thiện trang Bio trong vài phút."
    },
    {
        q: "Ai quyết định nội dung hiển thị?",
        a: "Hoàn toàn do bạn quyết định. Mọi thay đổi đều được lưu dưới dạng bản nháp (Draft) để bạn xem trước trên desktop và mobile trước khi chủ động nhấn Xuất bản."
    },
    {
        q: "AI có tự đăng trang không?",
        a: "Không. Trợ lý AI chỉ đề xuất bố cục và nội dung theo mô tả của bạn. Bạn luôn là người xem trước, chọn áp dụng vào bản nháp hay bỏ qua, và tự quyết định thời điểm xuất bản."
    },
    {
        q: "Đặt lịch và đặt bàn khác gì nhau?",
        a: "Đặt lịch dịch vụ (Spa/Salon/Cá nhân) hoạt động theo từng dịch vụ, thời lượng và khung giờ trống. Đặt bàn nhà hàng/café hoạt động theo số lượng khách, khu vực ngồi và trạng thái bàn — hai luồng nghiệp vụ hoàn toàn tách biệt."
    },
    {
        q: "Tôi có thể quản lý nhiều cửa hàng không?",
        a: "Có. Một tài khoản chủ trên LongBio có thể tạo và quản lý nhiều cửa hàng (Profile) độc lập với đường link, loại hình kinh doanh, hình ảnh, menu/dịch vụ và lịch đặt hoàn toàn tách biệt."
    }
];
