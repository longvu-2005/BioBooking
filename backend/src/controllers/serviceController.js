const { isSafeImageUrl } = require("../website/assets/assetReferenceHelper");
const serviceService = require("../services/serviceService");

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

const validateServicePayload = (body) => {
    const { name, description, price, durationMinutes, imageUrl, isActive } = body || {};

    if (!name || typeof name !== "string" || name.trim().length === 0) {
        return { error: { field: "name", message: "Tên dịch vụ là bắt buộc." } };
    }

    if (name.trim().length > 200) {
        return { error: { field: "name", message: "Tên dịch vụ không được vượt quá 200 ký tự." } };
    }

    if (description !== undefined && description !== null && typeof description !== "string") {
        return { error: { field: "description", message: "Mô tả phải là chuỗi ký tự." } };
    }

    if (typeof description === "string" && description.trim().length > 1000) {
        return { error: { field: "description", message: "Mô tả không được vượt quá 1000 ký tự." } };
    }

    const parsedPrice = Number(price);
    if (price === undefined || price === null || price === "" || !Number.isInteger(parsedPrice) || parsedPrice < 0) {
        return { error: { field: "price", message: "Giá dịch vụ phải là số nguyên lớn hơn hoặc bằng 0." } };
    }

    const parsedDuration = Number(durationMinutes);
    if (
        durationMinutes === undefined ||
        durationMinutes === null ||
        durationMinutes === "" ||
        !Number.isInteger(parsedDuration) ||
        parsedDuration <= 0
    ) {
        return { error: { field: "durationMinutes", message: "Thời lượng phải là số nguyên lớn hơn 0 (phút)." } };
    }

    if (imageUrl !== undefined && imageUrl !== null && imageUrl !== "") {
        if (typeof imageUrl !== "string" || imageUrl.trim().length > 500 || !isSafeImageUrl(imageUrl)) {
            return { error: { field: "imageUrl", message: "Image URL phải là đường dẫn http/https hoặc ảnh từ Asset Library hợp lệ (tối đa 500 ký tự)." } };
        }
    }

    return {
        data: {
            name,
            description,
            price: parsedPrice,
            durationMinutes: parsedDuration,
            imageUrl,
            isActive: isActive === undefined ? true : Boolean(isActive)
        }
    };
};

const listServices = async (req, res, next) => {
    try {
        const services = await serviceService.listServices(
            req.user.id,
            req.user.role,
            {
                search: req.query.search,
                status: req.query.status
            },
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            data: { services }
        });
    } catch (error) {
        return next(error);
    }
};

const getServiceById = async (req, res, next) => {
    try {
        const service = await serviceService.getServiceById(
            req.user.id,
            req.user.role,
            req.params.id,
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            data: { service }
        });
    } catch (error) {
        return next(error);
    }
};

const createService = async (req, res, next) => {
    try {
        const validation = validateServicePayload(req.body);
        if (validation.error) {
            return res.status(400).json({ success: false, ...validation.error });
        }

        const service = await serviceService.createService(
            req.user.id,
            req.user.role,
            validation.data,
            req.requestedProfileId ?? null
        );

        return res.status(201).json({
            success: true,
            message: "Tạo dịch vụ thành công.",
            data: { service }
        });
    } catch (error) {
        return next(error);
    }
};

const updateService = async (req, res, next) => {
    try {
        const validation = validateServicePayload(req.body);
        if (validation.error) {
            return res.status(400).json({ success: false, ...validation.error });
        }

        const service = await serviceService.updateService(
            req.user.id,
            req.user.role,
            req.params.id,
            validation.data,
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            message: "Cập nhật dịch vụ thành công.",
            data: { service }
        });
    } catch (error) {
        return next(error);
    }
};

const toggleService = async (req, res, next) => {
    try {
        const service = await serviceService.toggleServiceStatus(
            req.user.id,
            req.user.role,
            req.params.id,
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            message: service.isActive ? "Đã bật dịch vụ." : "Đã tạm ẩn dịch vụ.",
            data: { service }
        });
    } catch (error) {
        return next(error);
    }
};

const deleteService = async (req, res, next) => {
    try {
        await serviceService.deleteService(
            req.user.id,
            req.user.role,
            req.params.id,
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            message: "Đã xóa dịch vụ."
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    listServices,
    getServiceById,
    createService,
    updateService,
    toggleService,
    deleteService
};
