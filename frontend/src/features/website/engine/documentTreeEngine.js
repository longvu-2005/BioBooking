import { getComponentDefinitionPure } from "../registry/componentDefinitions.js";

export const MAX_NESTING_DEPTH = 6;
export const MAX_TOTAL_COMPONENTS = 200;
export const MAX_SECTIONS = 30;

const cloneJson = (obj) => JSON.parse(JSON.stringify(obj));

export const collectAllIds = (document) => {
    const ids = new Set();
    const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (typeof node.id === "string" && node.id) {
            ids.add(node.id);
        }
        if (Array.isArray(node.children)) {
            node.children.forEach(walk);
        }
    };
    const sections = Array.isArray(document?.sections) ? document.sections : [];
    sections.forEach(walk);
    return ids;
};

export const countTotalComponents = (document) => {
    let count = 0;
    const walk = (node) => {
        if (!node || typeof node !== "object") return;
        count += 1;
        if (Array.isArray(node.children)) {
            node.children.forEach(walk);
        }
    };
    const sections = Array.isArray(document?.sections) ? document.sections : [];
    sections.forEach((sec) => {
        if (Array.isArray(sec?.children)) {
            sec.children.forEach(walk);
        }
    });
    return count;
};

export const generateUniqueId = (document, prefix = "cmp") => {
    const existing = collectAllIds(document);
    const safePrefix = String(prefix || "cmp")
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 20) || "cmp";

    for (let attempt = 0; attempt < 100; attempt += 1) {
        const rand = Math.random().toString(36).slice(2, 8);
        const candidate = `${safePrefix}_${Date.now().toString(36)}_${rand}`;
        if (!existing.has(candidate)) {
            return candidate;
        }
    }
    let counter = 1;
    while (existing.has(`${safePrefix}_${counter}`)) {
        counter += 1;
    }
    return `${safePrefix}_${counter}`;
};

export const createComponentNode = (type, document) => {
    const def = getComponentDefinitionPure(type);
    if (!def) return null;

    const node = {
        id: generateUniqueId(document, `cmp_${type}`),
        type: def.type,
        version: def.version,
        props: cloneJson(def.defaultProps || {}),
        layout: {},
        styles: {},
        visibility: { desktop: true, tablet: true, mobile: true },
        responsive: {}
    };

    if (def.allowChildren) {
        node.children = [];
    }
    return node;
};

export const findNodeLocation = (document, nodeId) => {
    const sections = Array.isArray(document?.sections) ? document.sections : [];

    for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
        const sec = sections[sIdx];
        if (!sec || typeof sec !== "object") continue;

        if (sec.id === nodeId) {
            return {
                kind: "section",
                sectionId: sec.id,
                sectionIndex: sIdx,
                parentId: null,
                parentType: "page",
                index: sIdx,
                depth: 0,
                node: sec
            };
        }

        const walkChildren = (children, parentId, parentType, depth) => {
            if (!Array.isArray(children)) return null;
            for (let idx = 0; idx < children.length; idx += 1) {
                const child = children[idx];
                if (!child || typeof child !== "object") continue;
                if (child.id === nodeId) {
                    return {
                        kind: "component",
                        sectionId: sec.id,
                        sectionIndex: sIdx,
                        parentId,
                        parentType,
                        index: idx,
                        depth,
                        node: child
                    };
                }
                const found = walkChildren(child.children, child.id, child.type, depth + 1);
                if (found) return found;
            }
            return null;
        };

        const match = walkChildren(sec.children, sec.id, "section", 1);
        if (match) return match;
    }

    return null;
};

export const getSubtreeMaxDepth = (node) => {
    if (!node || typeof node !== "object") return 0;
    const children = Array.isArray(node.children) ? node.children : [];
    if (children.length === 0) return 1;
    let maxChild = 0;
    for (const child of children) {
        const d = getSubtreeMaxDepth(child);
        if (d > maxChild) maxChild = d;
    }
    return 1 + maxChild;
};

export const isDescendantOrSelf = (rootNode, targetId) => {
    if (!rootNode || typeof rootNode !== "object") return false;
    if (rootNode.id === targetId) return true;
    const children = Array.isArray(rootNode.children) ? rootNode.children : [];
    return children.some((child) => isDescendantOrSelf(child, targetId));
};

export const canDropIntoTarget = (document, dragPayload, targetContainerId) => {
    if (!document || !dragPayload || !targetContainerId) {
        return { allowed: false, reason: "Thông tin kéo thả không hợp lệ." };
    }

    const targetLoc = findNodeLocation(document, targetContainerId);
    if (!targetLoc) {
        return { allowed: false, reason: "Không tìm thấy vùng thả đích." };
    }

    let targetParentType = "section";
    let targetDepth = 0;

    if (targetLoc.kind === "component") {
        const targetDef = getComponentDefinitionPure(targetLoc.node.type);
        if (!targetDef || !targetDef.allowChildren) {
            return { allowed: false, reason: `Component '${targetLoc.node.type}' không hỗ trợ chứa component con.` };
        }
        targetParentType = targetLoc.node.type;
        targetDepth = targetLoc.depth;
    }

    if (dragPayload.source === "palette") {
        const def = getComponentDefinitionPure(dragPayload.componentType);
        if (!def) {
            return { allowed: false, reason: `Component '${dragPayload.componentType}' không thuộc whitelist Registry.` };
        }
        if (!def.allowedParents.includes(targetParentType)) {
            return {
                allowed: false,
                reason: `'${def.type}' không được phép nằm trong '${targetParentType}'.`
            };
        }
        if (targetDepth + 1 > MAX_NESTING_DEPTH) {
            return {
                allowed: false,
                reason: `Vượt quá độ sâu lồng nhau tối đa (${MAX_NESTING_DEPTH} cấp).`
            };
        }
        if (countTotalComponents(document) + 1 > MAX_TOTAL_COMPONENTS) {
            return {
                allowed: false,
                reason: `Vượt quá tổng số component tối đa (${MAX_TOTAL_COMPONENTS}).`
            };
        }
        return { allowed: true, targetLoc };
    }

    if (dragPayload.source === "canvas") {
        const sourceLoc = findNodeLocation(document, dragPayload.nodeId);
        if (!sourceLoc || sourceLoc.kind !== "component") {
            return { allowed: false, reason: "Không tìm thấy component nguồn." };
        }
        const sourceDef = getComponentDefinitionPure(sourceLoc.node.type);
        if (!sourceDef) {
            return { allowed: false, reason: "Component nguồn không hợp lệ." };
        }
        if (isDescendantOrSelf(sourceLoc.node, targetContainerId)) {
            return { allowed: false, reason: "Không thể thả container vào chính nó hoặc phần tử con của nó." };
        }
        if (!sourceDef.allowedParents.includes(targetParentType)) {
            return {
                allowed: false,
                reason: `'${sourceDef.type}' không được phép nằm trong '${targetParentType}'.`
            };
        }
        const subtreeDepth = getSubtreeMaxDepth(sourceLoc.node);
        if (targetDepth + subtreeDepth > MAX_NESTING_DEPTH) {
            return {
                allowed: false,
                reason: `Vượt quá độ sâu lồng nhau tối đa (${MAX_NESTING_DEPTH} cấp).`
            };
        }
        return { allowed: true, sourceLoc, targetLoc };
    }

    return { allowed: false, reason: "Loại thao tác kéo thả không được hỗ trợ." };
};

const insertIntoContainerMutable = (doc, containerId, index, node) => {
    const loc = findNodeLocation(doc, containerId);
    if (!loc) return false;
    if (!Array.isArray(loc.node.children)) {
        loc.node.children = [];
    }
    const clampedIndex = Math.max(0, Math.min(index, loc.node.children.length));
    loc.node.children.splice(clampedIndex, 0, node);
    return loc.sectionId;
};

const removeFromParentMutable = (doc, nodeId) => {
    const sections = Array.isArray(doc.sections) ? doc.sections : [];
    const removeWalk = (children) => {
        if (!Array.isArray(children)) return null;
        const idx = children.findIndex((c) => c && c.id === nodeId);
        if (idx !== -1) {
            const [removed] = children.splice(idx, 1);
            return removed;
        }
        for (const child of children) {
            const found = removeWalk(child?.children);
            if (found) return found;
        }
        return null;
    };

    for (const sec of sections) {
        const found = removeWalk(sec?.children);
        if (found) return found;
    }
    return null;
};

export const insertComponentAt = (document, componentType, targetContainerId, targetIndex) => {
    const check = canDropIntoTarget(
        document,
        { source: "palette", componentType },
        targetContainerId
    );
    if (!check.allowed) {
        return { ok: false, reason: check.reason };
    }

    const nextDoc = cloneJson(document);
    const newNode = createComponentNode(componentType, nextDoc);
    if (!newNode) {
        return { ok: false, reason: "Không thể khởi tạo component." };
    }

    const idx =
        typeof targetIndex === "number" && Number.isInteger(targetIndex)
            ? targetIndex
            : (check.targetLoc.node.children || []).length;

    const parentSectionId = insertIntoContainerMutable(nextDoc, targetContainerId, idx, newNode);
    if (!parentSectionId) {
        return { ok: false, reason: "Không thể chèn vào vùng thả đích." };
    }

    return {
        ok: true,
        document: nextDoc,
        insertedNode: newNode,
        parentSectionId
    };
};

export const moveComponentTo = (document, sourceNodeId, targetContainerId, targetIndex) => {
    const check = canDropIntoTarget(
        document,
        { source: "canvas", nodeId: sourceNodeId },
        targetContainerId
    );
    if (!check.allowed) {
        return { ok: false, reason: check.reason };
    }

    const { sourceLoc, targetLoc } = check;
    const rawIndex =
        typeof targetIndex === "number" && Number.isInteger(targetIndex)
            ? targetIndex
            : (targetLoc.node.children || []).length;

    let adjustedIndex = rawIndex;
    if (sourceLoc.parentId === targetContainerId && sourceLoc.index < rawIndex) {
        adjustedIndex = rawIndex - 1;
    }

    if (sourceLoc.parentId === targetContainerId && sourceLoc.index === adjustedIndex) {
        return {
            ok: true,
            document,
            movedNode: sourceLoc.node,
            parentSectionId: targetLoc.sectionId,
            noOp: true
        };
    }

    const nextDoc = cloneJson(document);
    const removed = removeFromParentMutable(nextDoc, sourceNodeId);
    if (!removed) {
        return { ok: false, reason: "Không thể tách component khỏi vị trí cũ." };
    }

    const parentSectionId = insertIntoContainerMutable(nextDoc, targetContainerId, adjustedIndex, removed);
    if (!parentSectionId) {
        return { ok: false, reason: "Không thể di chuyển component tới vị trí mới." };
    }

    return {
        ok: true,
        document: nextDoc,
        movedNode: removed,
        parentSectionId
    };
};

export const removeComponentById = (document, nodeId) => {
    const loc = findNodeLocation(document, nodeId);
    if (!loc || loc.kind !== "component") {
        return { ok: false, reason: "Chỉ có thể xóa component hợp lệ." };
    }

    const nextDoc = cloneJson(document);
    const removed = removeFromParentMutable(nextDoc, nodeId);
    if (!removed) {
        return { ok: false, reason: "Không tìm thấy component để xóa." };
    }

    return {
        ok: true,
        document: nextDoc,
        removedId: nodeId
    };
};

export const addEmptySection = (document) => {
    const sections = Array.isArray(document?.sections) ? document.sections : [];
    if (sections.length >= MAX_SECTIONS) {
        return { ok: false, reason: `Đã đạt giới hạn tối đa ${MAX_SECTIONS} sections.` };
    }
    const nextDoc = cloneJson(document);
    if (!Array.isArray(nextDoc.sections)) {
        nextDoc.sections = [];
    }
    const newSection = {
        id: generateUniqueId(nextDoc, "sec"),
        layout: { display: "flex", direction: "column", gap: 16 },
        styles: { paddingTop: 24, paddingBottom: 24 },
        visibility: { desktop: true, tablet: true, mobile: true },
        responsive: {},
        children: []
    };
    nextDoc.sections.push(newSection);
    return {
        ok: true,
        document: nextDoc,
        addedSection: newSection
    };
};

export const resolveSelectedNode = (document, selectedIdOrNode) => {
    const targetId =
        typeof selectedIdOrNode === "string"
            ? selectedIdOrNode
            : selectedIdOrNode?.id || null;

    if (!document || !targetId) {
        return null;
    }

    const loc = findNodeLocation(document, targetId);
    if (!loc) {
        return null;
    }

    return {
        kind: loc.kind,
        id: loc.node.id,
        parentSectionId: loc.kind === "section" ? null : loc.sectionId,
        parentId: loc.parentId,
        parentType: loc.parentType,
        index: loc.index,
        depth: loc.depth,
        node: loc.node
    };
};

const regenerateSubtreeIdsMutable = (node, usedIds, fallbackPrefix = "cmp") => {
    if (!node || typeof node !== "object") return;
    const basePrefix = node.type ? `cmp_${node.type}` : fallbackPrefix;
    const safePrefix = String(basePrefix)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 20) || "cmp";

    let newId = null;
    for (let attempt = 0; attempt < 100; attempt += 1) {
        const rand = Math.random().toString(36).slice(2, 8);
        const candidate = `${safePrefix}_${Date.now().toString(36)}_${rand}`;
        if (!usedIds.has(candidate)) {
            newId = candidate;
            break;
        }
    }
    if (!newId) {
        let counter = 1;
        while (usedIds.has(`${safePrefix}_${counter}`)) {
            counter += 1;
        }
        newId = `${safePrefix}_${counter}`;
    }

    usedIds.add(newId);
    node.id = newId;

    if (Array.isArray(node.children)) {
        for (const child of node.children) {
            regenerateSubtreeIdsMutable(child, usedIds, "cmp");
        }
    }
};

const countSubtreeComponents = (node) => {
    if (!node || typeof node !== "object") return 0;
    let total = 1;
    if (Array.isArray(node.children)) {
        for (const child of node.children) {
            total += countSubtreeComponents(child);
        }
    }
    return total;
};

export const moveSectionTo = (document, sourceSectionId, targetIndex) => {
    const sections = Array.isArray(document?.sections) ? document.sections : [];
    const sourceIndex = sections.findIndex((s) => s && s.id === sourceSectionId);
    if (sourceIndex === -1) {
        return { ok: false, reason: "Không tìm thấy Section nguồn." };
    }

    const rawIndex =
        typeof targetIndex === "number" && Number.isInteger(targetIndex)
            ? Math.max(0, Math.min(targetIndex, sections.length))
            : sections.length;

    let adjustedIndex = rawIndex;
    if (sourceIndex < rawIndex) {
        adjustedIndex = rawIndex - 1;
    }

    if (sourceIndex === adjustedIndex) {
        return {
            ok: true,
            document,
            movedSection: sections[sourceIndex],
            noOp: true
        };
    }

    const nextDoc = cloneJson(document);
    const [removed] = nextDoc.sections.splice(sourceIndex, 1);
    nextDoc.sections.splice(adjustedIndex, 0, removed);

    return {
        ok: true,
        document: nextDoc,
        movedSection: removed
    };
};

export const removeSectionById = (document, sectionId) => {
    const sections = Array.isArray(document?.sections) ? document.sections : [];
    const sourceIndex = sections.findIndex((s) => s && s.id === sectionId);
    if (sourceIndex === -1) {
        return { ok: false, reason: "Không tìm thấy Section để xóa." };
    }

    const nextDoc = cloneJson(document);
    nextDoc.sections.splice(sourceIndex, 1);

    return {
        ok: true,
        document: nextDoc,
        removedId: sectionId
    };
};

export const duplicateSectionById = (document, sectionId) => {
    const sections = Array.isArray(document?.sections) ? document.sections : [];
    const sourceIndex = sections.findIndex((s) => s && s.id === sectionId);
    if (sourceIndex === -1) {
        return { ok: false, reason: "Không tìm thấy Section để nhân bản." };
    }

    if (sections.length + 1 > MAX_SECTIONS) {
        return { ok: false, reason: `Đã đạt giới hạn tối đa ${MAX_SECTIONS} sections.` };
    }

    const sourceSection = sections[sourceIndex];
    const sectionCompCount = (sourceSection.children || []).reduce(
        (sum, child) => sum + countSubtreeComponents(child),
        0
    );
    if (countTotalComponents(document) + sectionCompCount > MAX_TOTAL_COMPONENTS) {
        return { ok: false, reason: `Vượt quá tổng số component tối đa (${MAX_TOTAL_COMPONENTS}).` };
    }

    const nextDoc = cloneJson(document);
    const usedIds = collectAllIds(nextDoc);
    const clonedSection = cloneJson(nextDoc.sections[sourceIndex]);
    regenerateSubtreeIdsMutable(clonedSection, usedIds, "sec");

    nextDoc.sections.splice(sourceIndex + 1, 0, clonedSection);

    return {
        ok: true,
        document: nextDoc,
        duplicatedSection: clonedSection
    };
};

export const duplicateComponentById = (document, nodeId) => {
    const loc = findNodeLocation(document, nodeId);
    if (!loc || loc.kind !== "component") {
        return { ok: false, reason: "Chỉ có thể nhân bản component hợp lệ." };
    }

    const subtreeCount = countSubtreeComponents(loc.node);
    if (countTotalComponents(document) + subtreeCount > MAX_TOTAL_COMPONENTS) {
        return { ok: false, reason: `Vượt quá tổng số component tối đa (${MAX_TOTAL_COMPONENTS}).` };
    }

    const nextDoc = cloneJson(document);
    const usedIds = collectAllIds(nextDoc);
    const clonedNode = cloneJson(loc.node);
    regenerateSubtreeIdsMutable(clonedNode, usedIds, "cmp");

    const parentSectionId = insertIntoContainerMutable(nextDoc, loc.parentId, loc.index + 1, clonedNode);
    if (!parentSectionId) {
        return { ok: false, reason: "Không thể nhân bản component vào container cha." };
    }

    return {
        ok: true,
        document: nextDoc,
        duplicatedNode: clonedNode,
        parentSectionId
    };
};

export const moveComponentByOffset = (document, nodeId, offset) => {
    if (offset !== -1 && offset !== 1) {
        return { ok: false, reason: "Hướng di chuyển chỉ hỗ trợ lên (-1) hoặc xuống (+1)." };
    }

    const loc = findNodeLocation(document, nodeId);
    if (!loc || loc.kind !== "component") {
        return { ok: false, reason: "Không tìm thấy component để di chuyển." };
    }

    const parentLoc = findNodeLocation(document, loc.parentId);
    const siblings = Array.isArray(parentLoc?.node?.children) ? parentLoc.node.children : [];

    if (offset === -1) {
        if (loc.index <= 0) {
            return {
                ok: true,
                document,
                movedNode: loc.node,
                parentSectionId: loc.sectionId,
                noOp: true
            };
        }
        return moveComponentTo(document, nodeId, loc.parentId, loc.index - 1);
    }

    if (loc.index >= siblings.length - 1) {
        return {
            ok: true,
            document,
            movedNode: loc.node,
            parentSectionId: loc.sectionId,
            noOp: true
        };
    }

    return moveComponentTo(document, nodeId, loc.parentId, loc.index + 2);
};

export const moveSectionByOffset = (document, sectionId, offset) => {
    if (offset !== -1 && offset !== 1) {
        return { ok: false, reason: "Hướng di chuyển Section chỉ hỗ trợ lên (-1) hoặc xuống (+1)." };
    }

    const sections = Array.isArray(document?.sections) ? document.sections : [];
    const sourceIndex = sections.findIndex((s) => s && s.id === sectionId);
    if (sourceIndex === -1) {
        return { ok: false, reason: "Không tìm thấy Section để di chuyển." };
    }

    if (offset === -1) {
        if (sourceIndex <= 0) {
            return {
                ok: true,
                document,
                movedSection: sections[sourceIndex],
                noOp: true
            };
        }
        return moveSectionTo(document, sectionId, sourceIndex - 1);
    }

    if (sourceIndex >= sections.length - 1) {
        return {
            ok: true,
            document,
            movedSection: sections[sourceIndex],
            noOp: true
        };
    }

    return moveSectionTo(document, sectionId, sourceIndex + 2);
};

export const listValidMoveTargets = (document, nodeId) => {
    const sourceLoc = findNodeLocation(document, nodeId);
    if (!sourceLoc || sourceLoc.kind !== "component") {
        return [];
    }

    const sections = Array.isArray(document?.sections) ? document.sections : [];
    const targets = [];

    sections.forEach((sec, sIdx) => {
        if (!sec || typeof sec !== "object") return;

        const secCheck = canDropIntoTarget(document, { source: "canvas", nodeId }, sec.id);
        if (secCheck.allowed) {
            targets.push({
                containerId: sec.id,
                kind: "section",
                label: `Section ${sIdx + 1} (#${sec.id})`,
                sectionId: sec.id,
                childCount: Array.isArray(sec.children) ? sec.children.length : 0,
                isCurrentParent: sec.id === sourceLoc.parentId
            });
        }

        const walkContainers = (children) => {
            if (!Array.isArray(children)) return;
            for (const child of children) {
                if (!child || typeof child !== "object") continue;
                const def = getComponentDefinitionPure(child.type);
                if (def?.allowChildren) {
                    const check = canDropIntoTarget(document, { source: "canvas", nodeId }, child.id);
                    if (check.allowed) {
                        targets.push({
                            containerId: child.id,
                            kind: "component",
                            label: `${def.label || child.type} (#${child.id}) · Section ${sIdx + 1}`,
                            sectionId: sec.id,
                            childCount: Array.isArray(child.children) ? child.children.length : 0,
                            isCurrentParent: child.id === sourceLoc.parentId
                        });
                    }
                    walkContainers(child.children);
                }
            }
        };

        walkContainers(sec.children);
    });

    return targets;
};

export const updateComponentProps = (document, componentId, propPatch = {}) => {
    if (!document || !componentId || !propPatch || typeof propPatch !== "object") {
        return { document, noOp: true, updatedNode: null };
    }

    const loc = findNodeLocation(document, componentId);
    if (!loc || loc.kind !== "component" || !loc.node) {
        return { document, noOp: true, updatedNode: null };
    }

    const existingProps = loc.node.props && typeof loc.node.props === "object" ? loc.node.props : {};
    const patchKeys = Object.keys(propPatch);
    if (patchKeys.length === 0) {
        return { document, noOp: true, updatedNode: loc.node };
    }

    const isSame = patchKeys.every(
        (key) => JSON.stringify(existingProps[key]) === JSON.stringify(propPatch[key])
    );
    if (isSame) {
        return { document, noOp: true, updatedNode: loc.node };
    }

    const nextDoc = cloneJson(document);
    const nextLoc = findNodeLocation(nextDoc, componentId);
    if (!nextLoc || !nextLoc.node) {
        return { document, noOp: true, updatedNode: null };
    }

    nextLoc.node.props = {
        ...(nextLoc.node.props && typeof nextLoc.node.props === "object" ? nextLoc.node.props : {}),
        ...cloneJson(propPatch)
    };

    return {
        document: nextDoc,
        noOp: false,
        updatedNode: nextLoc.node
    };
};
