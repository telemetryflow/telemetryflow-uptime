// =============================================================================
// i18n Locale — Russian (RU) — cardinality (Cardinality Explorer: profiles / usage / recs)
// =============================================================================

export default {
  "cardinality.title": "Обозреватель кардинальности",
  "cardinality.subtitle":
    "Кардинальность по столбцам, использование в фильтрах и рекомендации по уровням для каждой возможности коллектора.",

  // Filters
  "cardinality.filter.title": "Фильтры",
  "cardinality.filter.searchPlaceholder": "Поиск таблицы или столбца…",
  "cardinality.filter.allCapabilities": "Все возможности",
  "cardinality.filter.allSignals": "Все сигналы",
  "cardinality.filter.allTiers": "Все уровни",

  // Tiers
  "cardinality.tier.t1": "Ключ",
  "cardinality.tier.t2": "Skip-Index",
  "cardinality.tier.t3": "Производный",
  "cardinality.tier.t4": "Полезная нагрузка",
  "cardinality.tier.t5": "Выборочный",

  // Charts
  "cardinality.charts.groupTitle": "Обзор кардинальности",
  "cardinality.charts.tierTitle": "Столбцы по уровням",
  "cardinality.charts.tierSubtitle": "Распределение по T1–T5",
  "cardinality.charts.tierDescription":
    "Как профилированные столбцы распределены по пяти уровням кардинальности.",
  "cardinality.charts.capabilityTitle": "Столбцы по возможностям",
  "cardinality.charts.capabilitySubtitle": "По каждой возможности коллектора",
  "cardinality.charts.capabilityDescription":
    "Профилированные столбцы, сгруппированные по возможности коллектора TFO-Agent, которая наполняет таблицу.",

  // Profiles table
  "cardinality.table.title": "Профили столбцов",
  "cardinality.table.subtitle": "Профили кардинальности по столбцам",
  "cardinality.table.countLabel": "столбцов",
  "cardinality.table.searchPlaceholder": "Поиск столбцов…",
  "cardinality.table.viewDetail": "Показать подробности",
  "cardinality.table.column": "Столбец",
  "cardinality.table.columnSub": "Имя атрибута",
  "cardinality.table.tableName": "Таблица",
  "cardinality.table.tableNameSub": "Таблица сигнала",
  "cardinality.table.capability": "Возможность",
  "cardinality.table.capabilitySub": "Коллектор",
  "cardinality.table.tier": "Уровень",
  "cardinality.table.tierSub": "T1–T5",
  "cardinality.table.cardinality": "Кардинальность",
  "cardinality.table.cardinalitySub": "Оценка уникальных",
  "cardinality.table.growth": "Рост за 7 дней",
  "cardinality.table.growthSub": "Изменение за 7 дней",
  "cardinality.table.filterUsage": "Использование в фильтрах",
  "cardinality.table.filterUsageSub": "Количество запросов",
  "cardinality.table.lastProfiled": "Последнее профилирование",
  "cardinality.table.lastProfiledSub": "Последняя выборка",

  // Usage table
  "cardinality.usage.title": "Использование в фильтрах",
  "cardinality.usage.subtitle": "Статистика столбцов, извлечённая из журналов запросов",
  "cardinality.usage.countLabel": "столбцов",
  "cardinality.usage.searchPlaceholder": "Поиск столбцов…",
  "cardinality.usage.filterQueries": "Запросы с фильтром",
  "cardinality.usage.filterQueriesSub": "Раз отфильтровано",
  "cardinality.usage.selectivity": "Средняя селективность",
  "cardinality.usage.selectivitySub": "Результат / просмотрено",
  "cardinality.usage.p95ScanRows": "P95 просмотр строк",
  "cardinality.usage.p95ScanRowsSub": "95-й перцентиль",
  "cardinality.usage.interval": "Интервал",
  "cardinality.usage.intervalSub": "Последнее окно",

  // Recommendations table
  "cardinality.rec.title": "Рекомендации по уровням",
  "cardinality.rec.subtitle": "Рекомендации по политике с оценкой затрат — утвердите, чтобы записать проверяемое решение (ничего не применяется автоматически)",
  "cardinality.rec.countLabel": "рекомендаций",
  "cardinality.rec.searchPlaceholder": "Поиск столбцов…",
  "cardinality.rec.current": "Текущий",
  "cardinality.rec.currentSub": "Текущий уровень",
  "cardinality.rec.recommended": "Рекомендуемый",
  "cardinality.rec.recommendedSub": "Предлагаемый уровень",
  "cardinality.rec.priority": "Приоритет",
  "cardinality.rec.prioritySub": "Влияние",
  "cardinality.rec.reason": "Причина",
  "cardinality.rec.reasonSub": "Обоснование",

  // Recommendations — Wave 4 (cost estimate + hysteresis + approve workflow)
  "cardinality.rec.actionTitle": "Действие",
  "cardinality.rec.approve": "Утвердить",
  "cardinality.rec.reject": "Отклонить",
  "cardinality.rec.cost": "Оценка затрат",
  "cardinality.rec.costSub": "Дельта хранения / просмотра",
  "cardinality.rec.scan": "просмотр",
  "cardinality.rec.status": "Статус",
  "cardinality.rec.statusSub": "Сигнал / решение",
  "cardinality.rec.sustained": "Устойчивый",
  "cardinality.rec.pending": "В ожидании",

  // Decision status
  "cardinality.decision.proposed": "Предложено",
  "cardinality.decision.approved": "Утверждено",
  "cardinality.decision.rejected": "Отклонено",
  "cardinality.decision.applied": "Применено",
  "cardinality.decision.rolled_back": "Откачено",

  // Decision audit log
  "cardinality.changes.title": "Журнал аудита решений",
  "cardinality.changes.subtitle": "Утверждённые / отклонённые изменения уровней — ничего не применяется автоматически",
  "cardinality.changes.countLabel": "решений",
  "cardinality.changes.searchPlaceholder": "Поиск столбцов…",
  "cardinality.changes.decision": "Решение",
  "cardinality.changes.decisionSub": "Исход",
  "cardinality.changes.storageDelta": "Хранение Δ",
  "cardinality.changes.storageDeltaSub": "Оценочное изменение",
  "cardinality.changes.approvedBy": "Решение принял",
  "cardinality.changes.approvedBySub": "Утвердивший",
  "cardinality.changes.decidedAt": "Решено в",
  "cardinality.changes.decidedAtSub": "Метка времени",

  // Priority
  "cardinality.priority.high": "Высокий",
  "cardinality.priority.medium": "Средний",
  "cardinality.priority.low": "Низкий",

  // Detail drawer
  "cardinality.detail.title": "Подробности столбца",
  "cardinality.detail.subtitle": "Профиль кардинальности, использование и рекомендация",
  "cardinality.detail.signal": "Сигнал",
  "cardinality.detail.module": "Модуль",
  "cardinality.detail.status": "Статус",
  "cardinality.detail.nonNull": "Доля не-null",
  "cardinality.detail.infoTitle": "Информация о столбце",
  "cardinality.detail.recTitle": "Рекомендация",
  "cardinality.detail.rawJson": "Исходный JSON",
  "cardinality.detail.viewRawJson": "Показать исходный JSON",

  // Navigation
  "cardinality.nav.explorer": "Обозреватель кардинальности",
};
