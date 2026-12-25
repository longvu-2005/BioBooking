export const SLUG_REGEX = /^[a-z0-9-]+$/;

export const FIRST_BIO_STEPS = [
    { step: 1, label: "Chào mừng" },
    { step: 2, label: "Loại Bio" },
    { step: 3, label: "Thương hiệu" },
    { step: 4, label: "Hình ảnh" },
    { step: 5, label: "Xem trước" },
    { step: 6, label: "Xuất bản" }
];

export const THEME_OPTIONS = [
    { id: "pink", label: "Hồng", hex: "#ec4899" },
    { id: "purple", label: "Tím", hex: "#7c3aed" },
    { id: "blue", label: "Xanh dương", hex: "#2563eb" },
    { id: "green", label: "Xanh ngọc", hex: "#059669" },
    { id: "orange", label: "Cam ấm", hex: "#ea580c" }
];

export const BIO_TYPE_OPTIONS = [
    {
        id: "spa_salon",
        businessType: "spa_salon",
        defaultModules: ["service_booking"],
        themeColor: "pink",
        title: "Spa / Salon",
        subtitle: "Chăm sóc sắc đẹp, tóc, nail & thư giãn",
        description: "Giới thiệu bảng dịch vụ, không gian thư giãn và cho phép khách đặt lịch hẹn trực tiếp.",
        exampleText: "VD: Glow Studio Spa • Massage thư giãn, chăm sóc da • Đặt lịch 24/7",
        moduleSummary: "Bật sẵn: Đặt lịch dịch vụ"
    },
    {
        id: "restaurant",
        businessType: "restaurant",
        defaultModules: ["menu_catalog", "table_reservation"],
        themeColor: "orange",
        title: "Nhà hàng / Quán ăn",
        subtitle: "Ẩm thực, lẩu nướng, bistro & đặt bàn",
        description: "Trưng bày thực đơn món nổi bật, địa chỉ quán và nhận đặt bàn trước theo khung giờ.",
        exampleText: "VD: Bếp Nhà Mộc • Món Việt gia đình • Menu trực tuyến & Đặt bàn",
        moduleSummary: "Bật sẵn: Thực đơn & Đặt bàn"
    },
    {
        id: "cafe",
        businessType: "cafe",
        defaultModules: ["menu_catalog", "table_reservation"],
        themeColor: "green",
        title: "Quán cà phê / Trà sữa",
        subtitle: "Cà phê specialty, trà trái cây & bánh ngọt",
        description: "Chia sẻ menu đồ uống, không gian check-in và kết nối nhanh với khách hàng trẻ.",
        exampleText: "VD: Hiên Cà Phê • Pour-over & Matcha • Xem menu & Giờ mở cửa",
        moduleSummary: "Bật sẵn: Thực đơn & Đặt chỗ"
    },
    {
        id: "shop",
        businessType: "personal_brand",
        defaultModules: [],
        themeColor: "blue",
        title: "Cửa hàng (Shop)",
        subtitle: "Thời trang, mỹ phẩm, phụ kiện & bán lẻ",
        description: "Trang Bio trưng bày thương hiệu cửa hàng, địa chỉ mua sắm và các kênh liên hệ đặt hàng.",
        exampleText: "VD: Tiệm Nhà Nắng • Phụ kiện thủ công • Link Shopee, Zalo, Instagram",
        moduleSummary: "Chế độ Bio bán lẻ (không ép lịch hẹn)"
    },
    {
        id: "personal_brand",
        businessType: "personal_brand",
        defaultModules: [],
        themeColor: "purple",
        title: "Thương hiệu cá nhân",
        subtitle: "Creator, Freelancer, Coach & Chuyên gia",
        description: "Tập hợp hồ sơ cá nhân, portfolio hình ảnh và liên kết mạng xã hội trên một link duy nhất.",
        exampleText: "VD: Minh Anh Creative • Nhiếp ảnh & Thiết kế • Portfolio & Liên hệ",
        moduleSummary: "Chế độ Bio cá nhân tinh gọn"
    }
];

export const getBioTypeOption = (optionId) =>
    BIO_TYPE_OPTIONS.find((item) => item.id === optionId) || BIO_TYPE_OPTIONS[0];

export const inferBioTypeOptionFromProfile = (profile, storedOptionId = null) => {
    if (storedOptionId && BIO_TYPE_OPTIONS.some((item) => item.id === storedOptionId)) {
        return storedOptionId;
    }
    const bt = profile?.businessType;
    if (bt === "spa_salon" || bt === "restaurant" || bt === "cafe" || bt === "personal_brand") {
        return bt;
    }
    return "spa_salon";
};

export const slugifyShopName = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 100);

export const getBioPreviewSuggestions = (formData = {}) => {
    const suggestions = [];
    if (!String(formData.bio || "").trim()) {
        suggestions.push("Thêm mô tả ngắn giúp khách hiểu ngay điểm nổi bật của bạn.");
    }
    if (!String(formData.avatarUrl || "").trim() && !String(formData.coverImageUrl || "").trim()) {
        suggestions.push("Thêm ảnh đại diện hoặc ảnh bìa để trang Bio trông chuyên nghiệp hơn.");
    }
    if (!String(formData.address || "").trim()) {
        suggestions.push("Bạn có thể bổ sung địa chỉ sau trong Dashboard nếu có cửa hàng trực tiếp.");
    }
    return suggestions;
};

export const buildOnboardingProfilePayload = (formData = {}, optionId = "spa_salon") => {
    const selectedOption = getBioTypeOption(optionId);
    const trimmedBio = String(formData.bio || "").trim();
    const trimmedAddress = String(formData.address || "").trim();
    const trimmedAvatar = String(formData.avatarUrl || "").trim();
    const trimmedCover = String(formData.coverImageUrl || "").trim();

    return {
        shopName: String(formData.shopName || "").trim(),
        slug: String(formData.slug || "").trim().toLowerCase(),
        businessType: selectedOption.businessType,
        enabledModules: [...selectedOption.defaultModules],
        themeColor: formData.themeColor || selectedOption.themeColor || "pink",
        bio: trimmedBio || null,
        address: trimmedAddress || null,
        avatarUrl: trimmedAvatar || null,
        coverImageUrl: trimmedCover || null
    };
};
