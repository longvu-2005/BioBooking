const hasTimeOverlap = (startA, endA, startB, endB) => startA < endB && endA > startB;

const normalizeArea = (value) => (typeof value === "string" ? value.trim().toLowerCase() : "");

const compareTablesForSingleFit = (a, b) => {
    if (a.capacity !== b.capacity) return a.capacity - b.capacity;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.id.localeCompare(b.id);
};

const compareTablesForCombine = (a, b) => {
    if (a.capacity !== b.capacity) return b.capacity - a.capacity;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.id.localeCompare(b.id);
};

const pickMinimalCombination = (candidates, partySize) => {
    const ordered = [...candidates].sort(compareTablesForCombine);
    const chosen = [];
    let total = 0;

    for (const table of ordered) {
        chosen.push(table);
        total += table.capacity;
        if (total >= partySize) {
            return {
                allocated: true,
                tables: [...chosen].sort((a, b) => a.id.localeCompare(b.id)),
                totalCapacity: total
            };
        }
    }

    return { allocated: false, tables: [], totalCapacity: total };
};

const allocateTablesForReservation = ({
    tables = [],
    occupiedTableIds = new Set(),
    partySize,
    allowTableCombine = false,
    areaPreference = null
}) => {
    const available = tables
        .map((t) => ({
            id: String(t.Id || t.id).toLowerCase(),
            tableCode: t.TableCode || t.tableCode,
            tableName: t.TableName ?? t.tableName ?? null,
            areaName: t.AreaName ?? t.areaName ?? null,
            capacity: Number(t.Capacity ?? t.capacity),
            allowCombine: Boolean(t.AllowCombine ?? t.allowCombine),
            status: t.Status || t.status,
            sortOrder: Number(t.SortOrder ?? t.sortOrder ?? 0)
        }))
        .filter((t) => t.status === "active" && t.capacity > 0 && !occupiedTableIds.has(t.id));

    const prefArea = normalizeArea(areaPreference);

    // 1. Prefer single table matching areaPreference
    if (prefArea) {
        const areaSingleFits = available
            .filter((t) => normalizeArea(t.areaName) === prefArea && t.capacity >= partySize)
            .sort(compareTablesForSingleFit);
        if (areaSingleFits.length > 0) {
            return {
                allocated: true,
                tables: [areaSingleFits[0]],
                totalCapacity: areaSingleFits[0].capacity
            };
        }
    }

    // 2. Fallback: best-fit single table across all areas
    const singleFits = available
        .filter((t) => t.capacity >= partySize)
        .sort(compareTablesForSingleFit);
    if (singleFits.length > 0) {
        return {
            allocated: true,
            tables: [singleFits[0]],
            totalCapacity: singleFits[0].capacity
        };
    }

    // 3. Table combination (only when restaurant allows combining AND tables have allowCombine=true)
    if (!allowTableCombine) {
        return { allocated: false, tables: [], totalCapacity: 0 };
    }

    const combinable = available.filter((t) => t.allowCombine);
    if (prefArea) {
        const areaCombinable = combinable.filter((t) => normalizeArea(t.areaName) === prefArea);
        const areaRes = pickMinimalCombination(areaCombinable, partySize);
        if (areaRes.allocated) {
            return areaRes;
        }
    }

    return pickMinimalCombination(combinable, partySize);
};

module.exports = {
    hasTimeOverlap,
    allocateTablesForReservation
};
