const { SCHEMA_VERSION } = require("../componentRegistry");
const { deepCloneJson } = require("./templateInstantiator");
const { validateTemplateDefinition } = require("./templateValidator");

const deepFreeze = (obj) => {
    if (!obj || typeof obj !== "object" || Object.isFrozen(obj)) {
        return obj;
    }
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
        deepFreeze(obj[key]);
    }
    return obj;
};

const createTemplateRegistry = (initialTemplates = []) => {
    const templatesById = new Map();

    const register = (template) => {
        const check = validateTemplateDefinition(template);
        if (!check.valid) {
            throw new Error(`Invalid template '${template?.id || "unknown"}': ${check.errors.join("; ")}`);
        }
        if (templatesById.has(template.id)) {
            throw new Error(`Duplicate template id: '${template.id}'.`);
        }

        const frozenCopy = deepFreeze(deepCloneJson(template));
        templatesById.set(frozenCopy.id, frozenCopy);
        return deepCloneJson(frozenCopy);
    };

    const getById = (id) => {
        const found = templatesById.get(id);
        return found ? deepCloneJson(found) : null;
    };

    const has = (id) => templatesById.has(id);

    const list = ({ pageType = null, category = null, status = null, includeInactive = false } = {}) => {
        const result = [];
        for (const tpl of templatesById.values()) {
            if (!includeInactive && tpl.status !== "active") continue;
            if (status && tpl.status !== status) continue;
            if (category && tpl.category !== category) continue;
            if (pageType && !tpl.supportedPageTypes.includes(pageType)) continue;
            result.push(deepCloneJson(tpl));
        }
        return result;
    };

    const size = () => templatesById.size;

    for (const tpl of initialTemplates) {
        register(tpl);
    }

    return {
        register,
        getById,
        has,
        list,
        size
    };
};

const SYSTEM_TEMPLATES = [
    {
        id: "personal-bio-minimal",
        name: "Personal Bio Tối Giản",
        description: "Mẫu trang giới thiệu cá nhân và đặt lịch nhanh gọn, tập trung vào dịch vụ cốt lõi.",
        category: "personal",
        thumbnail: null,
        supportedPageTypes: ["bio"],
        version: 1,
        status: "active",
        tags: ["bio", "toi-gian", "dat-lich"],
        document: {
            schemaVersion: SCHEMA_VERSION,
            pageMeta: {
                pageType: "bio",
                title: "Trang đặt lịch chính",
                description: "Giới thiệu dịch vụ và đặt lịch trực tuyến"
            },
            theme: { palette: "purple", primaryColor: "#7c3aed" },
            globalStyles: {},
            sections: [
                {
                    id: "tpl_pb_sec_hero",
                    layout: { display: "flex", direction: "column", gap: 12 },
                    styles: { paddingTop: 28, paddingBottom: 24, backgroundColor: "#faf5ff", borderRadius: 16 },
                    visibility: { desktop: true, tablet: true, mobile: true },
                    responsive: {},
                    children: [
                        {
                            id: "tpl_pb_heading",
                            type: "Heading",
                            props: { text: "Tên thương hiệu của bạn", level: "h1" },
                            layout: {},
                            styles: { textAlign: "center", fontSize: 30, color: "#111827" },
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: { mobile: { styles: { fontSize: 24 } } }
                        },
                        {
                            id: "tpl_pb_intro",
                            type: "Text",
                            props: { text: "Mô tả ngắn về phong cách phục vụ và thế mạnh nổi bật." },
                            layout: {},
                            styles: { textAlign: "center", color: "#4b5563" },
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: {}
                        }
                    ]
                },
                {
                    id: "tpl_pb_sec_booking",
                    layout: { display: "flex", direction: "column", gap: 16 },
                    styles: { paddingTop: 16, paddingBottom: 24 },
                    visibility: { desktop: true, tablet: true, mobile: true },
                    responsive: {},
                    children: [
                        {
                            id: "tpl_pb_booking",
                            type: "Booking",
                            props: { title: "Đặt lịch ngay", showWeeklyHours: true },
                            layout: {},
                            styles: {},
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: {}
                        }
                    ]
                }
            ]
        }
    },
    {
        id: "beauty-salon-classic",
        name: "Beauty & Nail Studio",
        description: "Bố cục nổi bật danh mục dịch vụ, thư viện ảnh mẫu và khối đặt lịch cho tiệm làm đẹp.",
        category: "beauty",
        thumbnail: null,
        supportedPageTypes: ["bio", "landing"],
        version: 1,
        status: "active",
        tags: ["nail", "beauty", "salon"],
        document: {
            schemaVersion: SCHEMA_VERSION,
            pageMeta: {
                pageType: "bio",
                title: "Trang chủ Beauty Studio",
                description: "Danh mục dịch vụ làm đẹp và đặt lịch hẹn"
            },
            theme: { palette: "purple", primaryColor: "#db2777" },
            globalStyles: {},
            sections: [
                {
                    id: "tpl_bs_sec_hero",
                    layout: { display: "flex", direction: "column", gap: 12 },
                    styles: { paddingTop: 32, paddingBottom: 24 },
                    visibility: { desktop: true, tablet: true, mobile: true },
                    responsive: {},
                    children: [
                        {
                            id: "tpl_bs_heading",
                            type: "Heading",
                            props: { text: "Chào mừng đến với Studio", level: "h1" },
                            layout: {},
                            styles: { textAlign: "center", fontSize: 32 },
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: { mobile: { styles: { fontSize: 24 } } }
                        },
                        {
                            id: "tpl_bs_cta",
                            type: "Button",
                            props: { label: "Đặt lịch ngay", actionType: "scroll_to_booking", target: "" },
                            layout: {},
                            styles: { textAlign: "center", backgroundColor: "#db2777", borderRadius: 12 },
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: {}
                        }
                    ]
                },
                {
                    id: "tpl_bs_sec_services",
                    layout: { display: "flex", direction: "column", gap: 16 },
                    styles: { paddingTop: 16, paddingBottom: 24 },
                    visibility: { desktop: true, tablet: true, mobile: true },
                    responsive: {},
                    children: [
                        {
                            id: "tpl_bs_services",
                            type: "Services",
                            props: { title: "Dịch vụ nổi bật", showPrices: true, showDuration: true },
                            layout: { columns: 2, gap: 12 },
                            styles: {},
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: { mobile: { layout: { columns: 1 } } }
                        },
                        {
                            id: "tpl_bs_gallery",
                            type: "Gallery",
                            props: { title: "Bộ sưu tập mẫu", assetIds: [], columns: 3 },
                            layout: { columns: 3, gap: 12 },
                            styles: {},
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: { mobile: { layout: { columns: 1 } } }
                        }
                    ]
                }
            ]
        }
    },
    {
        id: "business-landing-clean",
        name: "Landing Page Khuyến Mãi",
        description: "Trang giới thiệu chiến dịch ưu đãi gồm bảng giá, cột thông tin và nút kêu gọi đặt lịch.",
        category: "business",
        thumbnail: null,
        supportedPageTypes: ["landing"],
        version: 1,
        status: "active",
        tags: ["landing", "khuyen-mai", "bang-gia"],
        document: {
            schemaVersion: SCHEMA_VERSION,
            pageMeta: {
                pageType: "landing",
                title: "Ưu đãi đặc biệt",
                description: "Trang giới thiệu gói dịch vụ ưu đãi"
            },
            theme: { palette: "purple", primaryColor: "#7c3aed" },
            globalStyles: {},
            sections: [
                {
                    id: "tpl_bl_sec_hero",
                    layout: { display: "flex", direction: "column", gap: 14 },
                    styles: { paddingTop: 32, paddingBottom: 24 },
                    visibility: { desktop: true, tablet: true, mobile: true },
                    responsive: {},
                    children: [
                        {
                            id: "tpl_bl_heading",
                            type: "Heading",
                            props: { text: "Chương trình ưu đãi nổi bật", level: "h1" },
                            layout: {},
                            styles: { textAlign: "center", fontSize: 32 },
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: {}
                        },
                        {
                            id: "tpl_bl_cols",
                            type: "Columns",
                            props: { columns: 2, gap: 16 },
                            layout: { display: "grid", columns: 2, gap: 16 },
                            styles: {},
                            visibility: { desktop: true, tablet: true, mobile: true },
                            responsive: { mobile: { layout: { columns: 1 } } },
                            children: [
                                {
                                    id: "tpl_bl_pricing",
                                    type: "Pricing",
                                    props: {
                                        title: "Gói tham khảo",
                                        items: [
                                            { name: "Gói cơ bản", price: "199.000đ" },
                                            { name: "Gói nâng cao", price: "399.000đ" }
                                        ]
                                    },
                                    layout: {},
                                    styles: {},
                                    visibility: { desktop: true, tablet: true, mobile: true },
                                    responsive: {}
                                },
                                {
                                    id: "tpl_bl_contact",
                                    type: "Contact",
                                    props: { title: "Thông tin liên hệ", showAddress: true, showPhone: true },
                                    layout: {},
                                    styles: {},
                                    visibility: { desktop: true, tablet: true, mobile: true },
                                    responsive: {}
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    }
];

const systemTemplateRegistry = createTemplateRegistry(SYSTEM_TEMPLATES);

module.exports = {
    createTemplateRegistry,
    systemTemplateRegistry
};
