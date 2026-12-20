export const OP_LABELS = {
    update_content: "Cập nhật nội dung",
    update_style: "Cập nhật giao diện (Style)",
    update_layout: "Cập nhật bố cục (Layout)",
    add_component: "Thêm thành phần",
    remove_component: "Xóa thành phần",
    move_component: "Di chuyển thành phần",
    update_visibility: "Cập nhật hiển thị theo thiết bị"
};

export const getQuickPromptsForBusinessType = (businessType = "spa_salon") => {
    const bt = String(businessType || "spa_salon").toLowerCase();
    if (bt === "restaurant" || bt === "cafe") {
        return [
            "Thiết kế khu vực Thực đơn (Menu) nổi bật và dễ nhìn.",
            "Làm nổi bật các món đặc trưng và hình ảnh quán.",
            "Tối ưu nút và khu vực Đặt bàn trực tuyến."
        ];
    }
    return [
        "Thiết kế Hero section sang trọng, tinh tế.",
        "Làm nổi bật danh sách dịch vụ và bảng giá.",
        "Tối ưu giao diện Mobile gọn gàng hơn."
    ];
};

export const formatAiApiError = (err) => {
    const code = err?.response?.data?.code || null;
    const message =
        err?.response?.data?.message ||
        err?.message ||
        "Không thể kết nối tới AI Website Assistant. Vui lòng thử lại.";
    return {
        code,
        message,
        isVersionConflict: code === "DRAFT_VERSION_CONFLICT" || err?.response?.status === 409
    };
};
