export function getBioCompletionSteps(profile) {
    if (!profile) {
        return [];
    }

    const businessType = profile.businessType || "spa_salon";
    const enabledModules = Array.isArray(profile.enabledModules) ? profile.enabledModules : [];
    const hasBioAndMedia = Boolean(
        String(profile.bio || "").trim() &&
            (String(profile.avatarUrl || "").trim() || String(profile.coverImageUrl || "").trim())
    );
    const hasContact = Boolean(
        String(profile.phone || "").trim() ||
            String(profile.zaloUrl || "").trim() ||
            String(profile.publicEmail || "").trim() ||
            String(profile.facebookUrl || "").trim() ||
            String(profile.instagramUrl || "").trim()
    );

    const steps = [
        {
            id: "bio-brand",
            title: "Chỉnh sửa Bio & hình ảnh thương hiệu",
            description: "Bổ sung mô tả, ảnh đại diện hoặc ảnh bìa để tăng độ tin cậy.",
            to: "/dashboard/profile",
            cta: "Cập nhật Bio",
            completed: hasBioAndMedia
        },
        {
            id: "gallery",
            title: "Thêm ảnh Gallery",
            description: "Trưng bày không gian, sản phẩm hoặc portfolio nổi bật.",
            to: "/dashboard/profile",
            cta: "Mở thư viện ảnh",
            completed: false
        }
    ];

    if (businessType === "restaurant" || businessType === "cafe" || enabledModules.includes("menu_catalog")) {
        steps.push({
            id: "menu",
            title: "Thêm thực đơn (Menu)",
            description: "Đăng món ăn, đồ uống kèm giá để khách xem ngay trên Bio.",
            to: "/dashboard/menu",
            cta: "Quản lý Menu",
            completed: false
        });
    } else if (businessType === "spa_salon" || enabledModules.includes("service_booking")) {
        steps.push({
            id: "services",
            title: "Thêm dịch vụ",
            description: "Liệt kê bảng giá dịch vụ và thời lượng để khách dễ đặt lịch.",
            to: "/dashboard/services",
            cta: "Thêm dịch vụ",
            completed: false
        });
    }

    steps.push({
        id: "contact",
        title: "Thêm thông tin liên hệ",
        description: "Cập nhật số điện thoại, Zalo, email hoặc mạng xã hội.",
        to: "/dashboard/profile",
        cta: "Thêm liên hệ",
        completed: hasContact
    });

    if (profile.slug) {
        steps.push({
            id: "public-view",
            title: "Xem trang Bio công khai",
            description: "Kiểm tra trải nghiệm thực tế mà khách hàng sẽ nhìn thấy.",
            href: `/public/${profile.slug}`,
            cta: "Mở Bio",
            completed: true
        });
    }

    return steps;
}
