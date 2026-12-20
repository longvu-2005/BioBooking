const { COMPONENT_REGISTRY } = require("../website/componentRegistry");
const {
    MAX_NESTING_DEPTH,
    MAX_SECTIONS,
    MAX_TOTAL_COMPONENTS
} = require("../website/documentValidator");

const ALLOWED_PATCH_OPERATIONS = Object.freeze([
    "update_content",
    "update_style",
    "update_layout",
    "add_component",
    "remove_component",
    "move_component",
    "update_visibility"
]);

const IMPORTANT_COMPONENT_TYPES = new Set([
    "Booking",
    "TableReservation",
    "Services",
    "MenuCatalog",
    "Pricing",
    "Contact"
]);

const VALID_BREAKPOINTS = new Set(["desktop", "tablet", "mobile"]);
const ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

const cloneJson = (obj) => JSON.parse(JSON.stringify(obj));

const isPlainObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

const collectAllIds = (doc) => {
    const ids = new Set();
    const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (typeof node.id === "string" && node.id) ids.add(node.id);
        if (Array.isArray(node.children)) node.children.forEach(walk);
    };
    if (Array.isArray(doc?.sections)) doc.sections.forEach(walk);
    return ids;
};

const countComponents = (doc) => {
    let count = 0;
    const walk = (node) => {
        if (!node || typeof node !== "object") return;
        count += 1;
        if (Array.isArray(node.children)) node.children.forEach(walk);
    };
    if (Array.isArray(doc?.sections)) {
        for (const sec of doc.sections) {
            if (Array.isArray(sec?.children)) sec.children.forEach(walk);
        }
    }
    return count;
};

const findNodeById = (doc, targetId) => {
    const sections = Array.isArray(doc?.sections) ? doc.sections : [];
    for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
        const sec = sections[sIdx];
        if (sec?.id === targetId) {
            return { kind: "section", node: sec, parentArray: sections, parentNode: null, parentType: "root", index: sIdx, depth: 0 };
        }
        const walk = (children, parentNode, parentType, depth) => {
            if (!Array.isArray(children)) return null;
            for (let i = 0; i < children.length; i += 1) {
                const child = children[i];
                if (child?.id === targetId) {
                    return { kind: "component", node: child, parentArray: children, parentNode, parentType, index: i, depth };
                }
                if (Array.isArray(child?.children)) {
                    const found = walk(child.children, child, child.type, depth + 1);
                    if (found) return found;
                }
            }
            return null;
        };
        const found = walk(sec?.children, sec, "section", 1);
        if (found) return found;
    }
    return null;
};

const isDescendant = (ancestorNode, candidateId) => {
    if (!ancestorNode || !Array.isArray(ancestorNode.children)) return false;
    for (const child of ancestorNode.children) {
        if (child?.id === candidateId) return true;
        if (isDescendant(child, candidateId)) return true;
    }
    return false;
};

const generateUniqueNodeId = (doc, prefix = "cmp") => {
    const existing = collectAllIds(doc);
    const safePrefix = String(prefix || "cmp").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 18) || "cmp";
    for (let i = 0; i < 100; i += 1) {
        const candidate = `${safePrefix}_${Math.random().toString(36).slice(2, 8)}`;
        if (!existing.has(candidate)) return candidate;
    }
    let idx = 1;
    while (existing.has(`${safePrefix}_${idx}`)) idx += 1;
    return `${safePrefix}_${idx}`;
};

const normalizeNewComponent = (doc, rawComponent) => {
    const type = rawComponent?.type;
    const def = COMPONENT_REGISTRY[type];
    if (!def) {
        return { error: `Component type '${type}' không tồn tại trong Registry.` };
    }

    const existingIds = collectAllIds(doc);
    let nodeId = rawComponent.id;
    if (nodeId !== undefined && nodeId !== null && nodeId !== "") {
        if (typeof nodeId !== "string" || !ID_REGEX.test(nodeId)) {
            return { error: `Component id '${nodeId}' không hợp lệ.` };
        }
        if (existingIds.has(nodeId)) {
            return { error: `Duplicate component id: '${nodeId}'.` };
        }
    } else {
        nodeId = generateUniqueNodeId(doc, `cmp_${type}`);
    }

    const node = {
        id: nodeId,
        type: def.type,
        version: def.version || 1,
        props: isPlainObject(rawComponent.props)
            ? cloneJson({ ...(def.defaultProps || {}), ...rawComponent.props })
            : cloneJson(def.defaultProps || {}),
        layout: isPlainObject(rawComponent.layout) ? cloneJson(rawComponent.layout) : {},
        styles: isPlainObject(rawComponent.styles) ? cloneJson(rawComponent.styles) : {},
        visibility: isPlainObject(rawComponent.visibility)
            ? cloneJson({ desktop: true, tablet: true, mobile: true, ...rawComponent.visibility })
            : { desktop: true, tablet: true, mobile: true },
        responsive: isPlainObject(rawComponent.responsive) ? cloneJson(rawComponent.responsive) : {}
    };

    if (def.allowChildren) {
        node.children = [];
        if (Array.isArray(rawComponent.children)) {
            for (const rawChild of rawComponent.children) {
                const childDef = COMPONENT_REGISTRY[rawChild?.type];
                if (!childDef || !childDef.allowedParents.includes(def.type)) {
                    return { error: `Child '${rawChild?.type}' không hợp lệ trong '${def.type}'.` };
                }
                const normChild = normalizeNewComponent(doc, rawChild);
                if (normChild.error) return normChild;
                node.children.push(normChild.node);
            }
        }
    }

    return { node };
};

const applyPatchOperations = (baseDocument, operations) => {
    if (!isPlainObject(baseDocument) || !Array.isArray(baseDocument.sections)) {
        return { ok: false, errors: ["Document gốc không hợp lệ."], warnings: [] };
    }
    if (!Array.isArray(operations)) {
        return { ok: false, errors: ["operations phải là một mảng."], warnings: [] };
    }
    if (operations.length === 0) {
        return { ok: false, errors: ["AI không đề xuất thao tác chỉnh sửa nào."], warnings: [] };
    }
    if (operations.length > 30) {
        return { ok: false, errors: ["Số lượng operations vượt quá giới hạn 30."], warnings: [] };
    }

    const doc = cloneJson(baseDocument);
    const warnings = [];

    for (let i = 0; i < operations.length; i += 1) {
        const opObj = operations[i];
        if (!isPlainObject(opObj) || !ALLOWED_PATCH_OPERATIONS.includes(opObj.op)) {
            return {
                ok: false,
                errors: [`Operation[${i}] có loại '${opObj?.op}' không được phép.`],
                warnings: []
            };
        }

        const op = opObj.op;

        if (op === "update_content") {
            const targetId = opObj.targetNodeId;
            if (targetId === "pageMeta" && isPlainObject(opObj.props)) {
                doc.pageMeta = { ...(doc.pageMeta || {}), ...cloneJson(opObj.props) };
                continue;
            }
            const loc = findNodeById(doc, targetId);
            if (!loc || loc.kind !== "component") {
                return { ok: false, errors: [`Không tìm thấy component '${targetId}' để cập nhật nội dung.`], warnings: [] };
            }
            if (!isPlainObject(opObj.props)) {
                return { ok: false, errors: [`update_content cho '${targetId}' thiếu props hợp lệ.`], warnings: [] };
            }
            loc.node.props = { ...(loc.node.props || {}), ...cloneJson(opObj.props) };
            continue;
        }

        if (op === "update_style") {
            const targetId = opObj.targetNodeId;
            if (!isPlainObject(opObj.styles)) {
                return { ok: false, errors: [`update_style cho '${targetId}' thiếu styles hợp lệ.`], warnings: [] };
            }
            if (targetId === "globalStyles") {
                doc.globalStyles = { ...(doc.globalStyles || {}), ...cloneJson(opObj.styles) };
                continue;
            }
            if (targetId === "theme") {
                doc.theme = { ...(doc.theme || {}), ...cloneJson(opObj.styles) };
                continue;
            }
            const loc = findNodeById(doc, targetId);
            if (!loc) {
                return { ok: false, errors: [`Không tìm thấy node '${targetId}' để cập nhật style.`], warnings: [] };
            }
            const bp = opObj.breakpoint || "desktop";
            if (!VALID_BREAKPOINTS.has(bp)) {
                return { ok: false, errors: [`Breakpoint '${bp}' không hợp lệ.`], warnings: [] };
            }
            if (bp === "desktop") {
                loc.node.styles = { ...(loc.node.styles || {}), ...cloneJson(opObj.styles) };
            } else {
                loc.node.responsive = isPlainObject(loc.node.responsive) ? loc.node.responsive : {};
                loc.node.responsive[bp] = isPlainObject(loc.node.responsive[bp]) ? loc.node.responsive[bp] : {};
                loc.node.responsive[bp].styles = {
                    ...(loc.node.responsive[bp].styles || {}),
                    ...cloneJson(opObj.styles)
                };
            }
            continue;
        }

        if (op === "update_layout") {
            const targetId = opObj.targetNodeId;
            if (!isPlainObject(opObj.layout)) {
                return { ok: false, errors: [`update_layout cho '${targetId}' thiếu layout hợp lệ.`], warnings: [] };
            }
            const loc = findNodeById(doc, targetId);
            if (!loc) {
                return { ok: false, errors: [`Không tìm thấy node '${targetId}' để cập nhật layout.`], warnings: [] };
            }
            const bp = opObj.breakpoint || "desktop";
            if (!VALID_BREAKPOINTS.has(bp)) {
                return { ok: false, errors: [`Breakpoint '${bp}' không hợp lệ.`], warnings: [] };
            }
            if (bp === "desktop") {
                loc.node.layout = { ...(loc.node.layout || {}), ...cloneJson(opObj.layout) };
            } else {
                loc.node.responsive = isPlainObject(loc.node.responsive) ? loc.node.responsive : {};
                loc.node.responsive[bp] = isPlainObject(loc.node.responsive[bp]) ? loc.node.responsive[bp] : {};
                loc.node.responsive[bp].layout = {
                    ...(loc.node.responsive[bp].layout || {}),
                    ...cloneJson(opObj.layout)
                };
            }
            continue;
        }

        if (op === "update_visibility") {
            const targetId = opObj.targetNodeId;
            const loc = findNodeById(doc, targetId);
            if (!loc) {
                return { ok: false, errors: [`Không tìm thấy node '${targetId}' để cập nhật hiển thị.`], warnings: [] };
            }
            if (!isPlainObject(opObj.visibility)) {
                return { ok: false, errors: [`update_visibility cho '${targetId}' thiếu visibility hợp lệ.`], warnings: [] };
            }
            const nextVis = { desktop: true, tablet: true, mobile: true, ...(loc.node.visibility || {}) };
            for (const bp of ["desktop", "tablet", "mobile"]) {
                if (opObj.visibility[bp] !== undefined) {
                    nextVis[bp] = Boolean(opObj.visibility[bp]);
                }
            }
            loc.node.visibility = nextVis;
            continue;
        }

        if (op === "add_component") {
            const parentId = opObj.parentId;
            if (parentId === "root" && isPlainObject(opObj.section)) {
                if (doc.sections.length >= MAX_SECTIONS) {
                    return { ok: false, errors: [`Không thể vượt quá ${MAX_SECTIONS} sections.`], warnings: [] };
                }
                const secId = opObj.section.id && ID_REGEX.test(opObj.section.id) && !collectAllIds(doc).has(opObj.section.id)
                    ? opObj.section.id
                    : generateUniqueNodeId(doc, "sec");
                const newSection = {
                    id: secId,
                    layout: isPlainObject(opObj.section.layout) ? cloneJson(opObj.section.layout) : { display: "flex", direction: "column", gap: 16 },
                    styles: isPlainObject(opObj.section.styles) ? cloneJson(opObj.section.styles) : { paddingTop: 24, paddingBottom: 24 },
                    visibility: { desktop: true, tablet: true, mobile: true },
                    responsive: {},
                    children: []
                };
                if (Array.isArray(opObj.section.children)) {
                    for (const rawChild of opObj.section.children) {
                        const childDef = COMPONENT_REGISTRY[rawChild?.type];
                        if (!childDef || !childDef.allowedParents.includes("section")) {
                            return { ok: false, errors: [`Component '${rawChild?.type}' không được phép trong section.`], warnings: [] };
                        }
                        const norm = normalizeNewComponent(doc, rawChild);
                        if (norm.error) return { ok: false, errors: [norm.error], warnings: [] };
                        newSection.children.push(norm.node);
                    }
                }
                const insertIdx = Number.isInteger(opObj.index)
                    ? Math.max(0, Math.min(doc.sections.length, opObj.index))
                    : doc.sections.length;
                doc.sections.splice(insertIdx, 0, newSection);
                if (countComponents(doc) > MAX_TOTAL_COMPONENTS) {
                    return { ok: false, errors: [`Tổng số component vượt quá ${MAX_TOTAL_COMPONENTS}.`], warnings: [] };
                }
                continue;
            }

            const parentLoc = findNodeById(doc, parentId);
            if (!parentLoc) {
                return { ok: false, errors: [`Không tìm thấy parent '${parentId}'.`], warnings: [] };
            }
            const parentType = parentLoc.kind === "section" ? "section" : parentLoc.node.type;
            if (parentLoc.kind === "component" && !COMPONENT_REGISTRY[parentType]?.allowChildren) {
                return { ok: false, errors: [`Parent '${parentId}' (${parentType}) không hỗ trợ chứa component con.`], warnings: [] };
            }
            if (parentLoc.depth + 1 > MAX_NESTING_DEPTH) {
                return { ok: false, errors: [`Độ sâu lồng component vượt quá giới hạn ${MAX_NESTING_DEPTH}.`], warnings: [] };
            }

            const compDef = COMPONENT_REGISTRY[opObj.component?.type];
            if (!compDef) {
                return { ok: false, errors: [`Component '${opObj.component?.type}' không tồn tại trong Registry.`], warnings: [] };
            }
            if (!compDef.allowedParents.includes(parentType)) {
                return { ok: false, errors: [`Component '${compDef.type}' không được phép nằm trong '${parentType}'.`], warnings: [] };
            }

            const norm = normalizeNewComponent(doc, opObj.component);
            if (norm.error) {
                return { ok: false, errors: [norm.error], warnings: [] };
            }

            parentLoc.node.children = Array.isArray(parentLoc.node.children) ? parentLoc.node.children : [];
            const insertIdx = Number.isInteger(opObj.index)
                ? Math.max(0, Math.min(parentLoc.node.children.length, opObj.index))
                : parentLoc.node.children.length;
            parentLoc.node.children.splice(insertIdx, 0, norm.node);

            if (countComponents(doc) > MAX_TOTAL_COMPONENTS) {
                return { ok: false, errors: [`Tổng số component vượt quá ${MAX_TOTAL_COMPONENTS}.`], warnings: [] };
            }
            continue;
        }

        if (op === "remove_component") {
            const targetId = opObj.targetNodeId;
            const loc = findNodeById(doc, targetId);
            if (!loc) {
                return { ok: false, errors: [`Không tìm thấy node '${targetId}' để xóa.`], warnings: [] };
            }
            if (loc.kind === "section") {
                if (doc.sections.length <= 1) {
                    return { ok: false, errors: ["Không thể xóa section cuối cùng của trang."], warnings: [] };
                }
                const childCount = Array.isArray(loc.node.children) ? loc.node.children.length : 0;
                loc.parentArray.splice(loc.index, 1);
                warnings.push(`Thao tác sẽ xóa section '${targetId}'${childCount > 0 ? ` cùng ${childCount} component bên trong` : ""}.`);
                continue;
            }
            loc.parentArray.splice(loc.index, 1);
            if (IMPORTANT_COMPONENT_TYPES.has(loc.node.type)) {
                warnings.push(`Thao tác sẽ xóa component quan trọng '${loc.node.type}' (${targetId}).`);
            } else {
                warnings.push(`Thao tác sẽ xóa component '${loc.node.type}' (${targetId}).`);
            }
            continue;
        }

        if (op === "move_component") {
            const targetId = opObj.targetNodeId;
            const loc = findNodeById(doc, targetId);
            if (!loc) {
                return { ok: false, errors: [`Không tìm thấy node '${targetId}' để di chuyển.`], warnings: [] };
            }
            if (loc.kind === "section") {
                const targetIdx = Number.isInteger(opObj.index)
                    ? Math.max(0, Math.min(doc.sections.length - 1, opObj.index))
                    : doc.sections.length - 1;
                const [moved] = doc.sections.splice(loc.index, 1);
                doc.sections.splice(targetIdx, 0, moved);
                continue;
            }

            const targetParentId = opObj.targetParentId;
            if (targetParentId === targetId || isDescendant(loc.node, targetParentId)) {
                return { ok: false, errors: ["Không thể di chuyển component vào chính nó hoặc phần tử con của nó."], warnings: [] };
            }
            const destLoc = findNodeById(doc, targetParentId);
            if (!destLoc) {
                return { ok: false, errors: [`Không tìm thấy parent đích '${targetParentId}'.`], warnings: [] };
            }
            const destParentType = destLoc.kind === "section" ? "section" : destLoc.node.type;
            if (destLoc.kind === "component" && !COMPONENT_REGISTRY[destParentType]?.allowChildren) {
                return { ok: false, errors: [`Parent đích '${targetParentId}' không chứa được component con.`], warnings: [] };
            }
            const compDef = COMPONENT_REGISTRY[loc.node.type];
            if (!compDef || !compDef.allowedParents.includes(destParentType)) {
                return { ok: false, errors: [`Component '${loc.node.type}' không được phép nằm trong '${destParentType}'.`], warnings: [] };
            }

            const [movedNode] = loc.parentArray.splice(loc.index, 1);
            destLoc.node.children = Array.isArray(destLoc.node.children) ? destLoc.node.children : [];
            const rawIdx = Number.isInteger(opObj.index) ? opObj.index : destLoc.node.children.length;
            const boundedIdx = Math.max(0, Math.min(destLoc.node.children.length, rawIdx));
            destLoc.node.children.splice(boundedIdx, 0, movedNode);
        }
    }

    return {
        ok: true,
        document: doc,
        warnings,
        errors: []
    };
};

module.exports = {
    ALLOWED_PATCH_OPERATIONS,
    applyPatchOperations,
    findNodeById
};
