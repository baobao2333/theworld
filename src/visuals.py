"""Museum-grade celestial exhibits, Swiss-archival Hume rulers & restrained literary touchpoints."""
from html import escape as esc

# Standardized ACS classification metadata (100% zero-transliteration converged blueprint)
DOSSIER_OFFSETS = {
    "doc-001": [
        {
            "skin": "neutralized",
            "level": 2,
            "level_zh": "受限",
            "level_en": "Restricted",
            "class_en": "Neutralized",
            "class_zh": "Neutralized",
            "disruption": ("1 级", "Dark", "Dark", "muted"),
            "risk": ("1 级", "Notice", "Notice", "muted"),
            "stamp": "2089.12 封存",
            "hume_band": (82, 118, "环境 95 Hm · 静息 108 Hm · 2089 归零"),
            "hume_self": (108, "内在 108"),
        },
        {
            "skin": "archlich",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("2 级", "Vlam", "Vlam", "gold"),
            "risk": ("2 级", "Caution", "Caution", "warn"),
            "stamp": "40353.03 修订",
            "hume_band": (60, 135, "非拘禁协作监测 · 自身恒定 120 Hm"),
            "hume_self": (120, "自稳 120"),
        },
        {
            "skin": "reopen",
            "level": 5,
            "level_zh": "最高机密",
            "level_en": "Top Secret",
            "class_en": "Pending",
            "class_zh": "Pending",
            "disruption": ("2 级", "Vlam", "Vlam", "alert"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "2089.12 副探头",
            "hume_band": (95, 112, "表层 95.0 · 内腔副探头 108.0 Hm"),
            "hume_self": (108, "内腔 108"),
        },
    ],
    "doc-002": [
        {
            "skin": "terminal",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("1 级", "Dark", "Dark", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "2060.11 归档",
            "hume_band": (93, 103, "环境 95±2 · 节点微隆 102 Hm"),
            "hume_self": (102, "节点 102"),
        },
        {
            "skin": "starlab",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("2 级", "Vlam", "Vlam", "gold"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353 重审",
            "hume_band": (60, 135, "休眠 110 / 40353 峰值 134.8 Hm"),
            "hume_self": (110, "自稳 110"),
        },
    ],
    "doc-003": [
        {
            "skin": "transit",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Thaumiel",
            "class_zh": "Thaumiel",
            "disruption": ("4 级", "Ekhi", "Ekhi", "active"),
            "risk": ("2 级", "Caution", "Caution", "warn"),
            "stamp": "14901.08 现行",
            "hume_band": (84, 106, "集体认得走廊 102–106 Hm"),
        },
        {
            "skin": "collapse",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Decommissioned",
            "class_zh": "Decommissioned",
            "disruption": ("4 级", "Ekhi", "Ekhi", "alert"),
            "risk": ("4 级", "Danger", "Danger", "alert"),
            "stamp": "31017.09 废止",
            "hume_band": (60, 135, "31017 并发击穿 95 Hm 单一基准"),
        },
    ],
    "doc-004": [
        {
            "skin": "archive",
            "level": 1,
            "level_zh": "公开",
            "level_en": "Unrestricted",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("1 级", "Dark", "Dark", "muted"),
            "risk": ("1 级", "Notice", "Notice", "muted"),
            "stamp": "31017.09.04 14:00",
            "hue": "#BBCED8",
            "tau": 0.70,
            "hume_band": (94, 96, "例行年检 · 95.0 Hm · 浮子 +0.02 m"),
        },
        {
            "skin": "terminal",
            "level": 2,
            "level_zh": "受限",
            "level_en": "Restricted",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("2 级", "Vlam", "Vlam", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "31017.09.05 22:18",
            "hue": "#A7C4D3",
            "tau": 0.71,
            "hume_band": (93, 96, "EDI 重号故障 #AUT-0001 · 94.2 Hm"),
        },
        {
            "skin": "transit",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("3 级", "Keneq", "Keneq", "warn"),
            "risk": ("2 级", "Caution", "Caution", "warn"),
            "stamp": "31017.09.06 00:12",
            "hue": "#9DAABB",
            "tau": 0.715,
            "hume_band": (86, 98, "水下 -11.8 ℃ · 基准失锁 88.4 Hm"),
        },
        {
            "skin": "reopen",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Keter",
            "class_zh": "Keter",
            "disruption": ("4 级", "Ekhi", "Ekhi", "alert"),
            "risk": ("4 级", "Danger", "Danger", "alert"),
            "stamp": "31017.09.06 04:40",
            "hue": "#C18B97",
            "tau": 0.718,
            "hume_band": (70, 108, "引力反号 -1.00g · 72.6 Hm"),
        },
        {
            "skin": "collapse",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Pending",
            "class_zh": "Pending",
            "disruption": ("5 级", "Amida", "Amida", "alert"),
            "risk": ("5 级", "Critical", "Critical", "alert"),
            "stamp": "31017.09.06 05:45",
            "hue": "#E4F1F4",
            "tau": 0.72,
            "hume_band": (64, 118, "95 Hm 单一基准撕裂震荡"),
        },
        {
            "skin": "starlab",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Keter",
            "class_zh": "Keter",
            "disruption": ("4 级", "Ekhi", "Ekhi", "warn"),
            "risk": ("3 级", "Warning", "Warning", "warn"),
            "stamp": "31018.01.19 暂行",
            "hue": "#86B8C7",
            "tau": 0.73,
            "hume_band": (60, 135, "裂隙稳态四月 · 双岸通航界册"),
        },
        {
            "skin": "highmagic",
            "level": 5,
            "level_zh": "最高机密",
            "level_en": "Top Secret",
            "class_en": "Apollyon",
            "class_zh": "Apollyon",
            "disruption": ("5 级", "Amida", "Amida", "alert"),
            "risk": ("4 级", "Danger", "Danger", "alert"),
            "stamp": "40353.03 总编",
            "hue": "#9FCAC5",
            "tau": 0.84,
            "hume_band": (60, 135, "60–135 Hm 高魔梯度 · 常规 85–120"),
        },
        {
            "skin": "terminal",
            "level": 5,
            "level_zh": "最高机密",
            "level_en": "Top Secret",
            "class_en": "Pending",
            "class_zh": "Pending",
            "disruption": ("4 级", "Ekhi", "Ekhi", "alert"),
            "risk": ("4 级", "Danger", "Danger", "alert"),
            "stamp": "00:59:53 末秒缓存",
            "hue": "#858A99",
            "tau": 0.716,
            "hume_band": (72, 112, "拉闸前 0.8 s · #AUT-0001 内存快照"),
        },
    ],
    "doc-005": [
        {
            "skin": "eclipse",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Keter",
            "class_zh": "Keter",
            "disruption": ("5 级", "Amida", "Amida", "warn"),
            "risk": ("5 级", "Critical", "Critical", "alert"),
            "stamp": "40237 评估",
            "hume_band": (62, 132, "强锚 >125 压制非母本 <68 Hm"),
        },
        {
            "skin": "reopen",
            "level": 5,
            "level_zh": "最高机密",
            "level_en": "Top Secret",
            "class_en": "Keter",
            "class_zh": "Keter",
            "disruption": ("4 级", "Ekhi", "Ekhi", "alert"),
            "risk": ("4 级", "Danger", "Danger", "alert"),
            "stamp": "40353.03.20 急报",
            "hume_band": (60, 135, "VAR-01 凭 120 Hm 自稳抗定向溶解"),
            "hume_self": (120, "支点 120"),
        },
    ],
    "doc-006": [
        {
            "skin": "aido",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("3 级", "Keneq", "Keneq", "warn"),
            "risk": ("2 级", "Caution", "Caution", "warn"),
            "stamp": "2048.06 建档",
            "hume_band": (93, 105, "环境 95 · 落点微隆 102–105 Hm"),
            "hume_self": (104, "核 104"),
        },
        {
            "skin": "aido-pact",
            "level": 2,
            "level_zh": "受限",
            "level_en": "Restricted",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("1 级", "Dark", "Dark", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353 协约",
            "hume_band": (60, 135, "窄域 104 Hm 自稳核跨四万年不解体"),
            "hume_self": (104, "自稳 104"),
        },
    ],
    "doc-007": [
        {
            "skin": "eclipse",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("3 级", "Keneq", "Keneq", "warn"),
            "risk": ("4 级", "Danger", "Danger", "alert"),
            "stamp": "33418.04 封存",
            "hume_band": (62, 118, "白缝 62 Hm · 囚体 114 Hm · 外射跌 83 Hm"),
            "hume_self": (114, "囚体 114"),
        },
        {
            "skin": "starlight",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("2 级", "Vlam", "Vlam", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "35820 ／ 40353 修订",
            "hume_band": (60, 135, "七万零三盏活体岸灯稳态 122 Hm"),
            "hume_self": (122, "岸灯 122"),
        },
    ],
    "doc-008": [
        {
            "skin": "transit",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("2 级", "Vlam", "Vlam", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "18888.01 密档",
            "hume_band": (78, 112, "暗礁 78.6 · 白兔 106.2 · 宁壁 110.2 Hm"),
            "hume_self": (110, "自稳 110"),
        },
        {
            "skin": "starlab",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("3 级", "Keneq", "Keneq", "gold"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353.03 启封",
            "hume_band": (60, 135, "第 14,000,000 日孤历锚点 · 自稳 110.2 Hm"),
            "hume_self": (110, "孤历 110"),
        },
    ],
    "doc-009": [
        {
            "skin": "reopen",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Pending",
            "class_zh": "Pending",
            "disruption": ("2 级", "Vlam", "Vlam", "warn"),
            "risk": ("2 级", "Caution", "Caution", "warn"),
            "stamp": "40353.03.20 急立",
            "hume_band": (66, 120, "白缝 66.4 · 活扣领结残余自稳 106.8 Hm"),
            "hume_self": (107, "领结 107"),
        },
        {
            "skin": "archlich",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("1 级", "Dark", "Dark", "gold"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353.03.26 增补",
            "hume_band": (60, 135, "五大假说并列 · 104–107 Hm 频谱开放"),
            "hume_self": (106, "频谱 106"),
        },
        {
            "skin": "archlich",
            "level": 5,
            "level_zh": "最高机密",
            "level_en": "Top Secret",
            "class_en": "Explained",
            "class_zh": "Explained",
            "disruption": ("1 级", "Dark", "Dark", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353.03 底带",
            "hume_band": (106, 122, "06:09 106.8 · 06:18 120.1 Hm"),
            "hume_self": (120, "特征 120"),
        },
    ],
    "doc-010": [
        {
            "skin": "transit",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Euclid",
            "class_zh": "Euclid",
            "disruption": ("4 级", "Ekhi", "Ekhi", "gold"),
            "risk": ("2 级", "Caution", "Caution", "warn"),
            "stamp": "14901.09 现行",
            "hume_band": (86, 106, "断航 86.4 → 路由重连 104.3 Hm"),
            "hume_self": (104, "路由 104"),
        },
        {
            "skin": "highmagic",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Decommissioned",
            "class_zh": "Decommissioned",
            "disruption": ("3 级", "Keneq", "Keneq", "gold"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353.03 修订",
            "hume_band": (60, 135, "帝国解体 · 三万年路由字库遗骸留存"),
            "hume_self": (95, "残壳 95"),
        },
    ],
    "doc-011": [
        {
            "skin": "archive",
            "level": 3,
            "level_zh": "机密",
            "level_en": "Confidential",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("1 级", "Dark", "Dark", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "2060.11 初编",
            "hume_band": (93, 118, "初期不稳定窗口 · 普查索引档"),
            "hume_self": (108, "初期 108"),
        },
        {
            "skin": "archlich",
            "level": 4,
            "level_zh": "绝密",
            "level_en": "Secret",
            "class_en": "Explained",
            "class_zh": "Explained",
            "disruption": ("1 级", "Dark", "Dark", "gold"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353.03 终审",
            "hume_band": (95, 135, "三代样本闭环 · 109.4 / 120.2 / 134.8 Hm"),
            "hume_self": (135, "峰值 135"),
        },
    ],
    "doc-012": [
        {
            "skin": "terminal",
            "level": 1,
            "level_zh": "公开",
            "level_en": "Unrestricted",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("1 级", "Dark", "Dark", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "2038.11 建档",
            "hume_band": (93, 98, "环境 95 ± 1.5 · 周四限电十四分钟残响"),
            "hume_self": (95, "常态 95"),
        },
        {
            "skin": "transit",
            "level": 2,
            "level_zh": "受限",
            "level_en": "Restricted",
            "class_en": "Safe",
            "class_zh": "Safe",
            "disruption": ("1 级", "Dark", "Dark", "active"),
            "risk": ("1 级", "Notice", "Notice", "active"),
            "stamp": "40353.04 增补",
            "hume_band": (88, 102, "叠层后 +3.2 s 载波叠加冰港雾笛"),
            "hume_self": (96, "载波 96"),
        },
    ],
}

STORY_SKINS = {
    "window": "starlight",
    "play": "starlight",
    "leave": "tailor",
    "green": "starlight",
    "ice": "tailor",
    "morning": "terminal",
    "rain": "rain",
    "fiftythird": "rain",
    "pocket": "tailor",
    "staff": "tailor",
    "hem": "tailor",
    "clip": "tailor",
    "empty": "tailor",
    "scrap": "tailor",
    "electric": "terminal",
    "doors": "archive",
    "delay": "terminal",
    "will": "terminal",
    "nextstop": "transit",
    "letters": "starlight",
    "spider": "starlight",
    "summer": "chlorine",
    "wake": "archlich",
    "counter": "tailor",
    "seamwar": "seamclash",
    "return": "highmagic",
    "work": "terminal",
    "bridge": "transit",
    "hearing": "archive",
    "ashschool": "warfire",
    "port": "collapse",
    "clipper": "archive",
    "noonblade": "warfire",
    "misha": "eclipse",
    "beacon": "eclipse",
    "vigil": "archive",
    "redbuoy": "voidhunt",
    "clock": "chlorine",
    "spelling": "aido-pact",
    "last": "archlich",
    "bell": "brass",
    "hotel": "brass",
    "airfield": "skyways",
    "curtain": "theatre",
    "scissor": "voidhunt",
    "chalk": "tailor",
    "postcard": "rain",
    "rentnight": "tailor",
    "bai-notes": "tailor",
    "july-custom": "archive",
    "chart": "transit",
    "lexicon": "archive",
    "surveyor": "eclipse",
}

# Distinct spatial architectures — including 4 truly distinct layouts for the 4 Else stories!
STORY_LAYOUT = {
    "window": "threshold",
    "wake": "threshold",
    "return": "threshold",
    "seamwar": "threshold",
    "noonblade": "threshold",
    "misha": "threshold",
    "beacon": "threshold",
    "nextstop": "threshold",
    "letters": "chronicle",
    "spider": "chronicle",
    "ashschool": "chronicle",
    "fiftythird": "chronicle",
    "rain": "chronicle",
    "pocket": "chronicle",
    "summer": "chronicle",
    "clock": "chronicle",
    "rentnight": "mirror",
    "bai-notes": "mirror",
    "july-custom": "mirror",
    "morning": "meridian",
    "play": "meridian",
    "electric": "meridian",
    "delay": "meridian",
    "will": "chronicle",
    "work": "meridian",
    "doors": "meridian",
    "hearing": "meridian",
    "redbuoy": "meridian",
    "bridge": "meridian",
    "bell": "shaft",
    "hotel": "corridor",
    "curtain": "stage",
    "airfield": "skyline",
    "scissor": "duel",
    "port": "mirror",
    "clipper": "mirror",
    "spelling": "mirror",
    "last": "chronicle",
    "staff": "mirror",
    "clip": "mirror",
    "leave": "mirror",
    "hem": "mirror",
    "empty": "mirror",
    "scrap": "mirror",
    "counter": "mirror",
    "ice": "mirror",
    "green": "mirror",
    "vigil": "mirror",
    "chalk": "mirror",
    "postcard": "mirror",
    "chart": "mirror",
    "lexicon": "mirror",
    "surveyor": "mirror",
}

STORY_PLATES = {
    "window": ("assets/web/plates/snow_window_dream.webp", "2022.07.07 · 永恒雪夜的木格窗", "center 46%"),
    "play": ("assets/web/plates/harbor_boat.webp", "2026—2030 · 周四夜十点的渡口", "center 52%"),
    "leave": ("assets/web/plates/tailor.webp", "2031.09 · 打烊前的夜航", "center 48%"),
    "green": ("assets/web/plates/rainstop.webp", "2032.10 · 榕洲雨夜", "center 45%"),
    "ice": ("assets/web/plates/dessert.webp", "2034—2037 · 甜品店", "center 50%"),
    "morning": ("assets/web/plates/dessert.webp", "2056.04 · 河皋长信，次日上午九点", "center 52%"),
    "rain": ("assets/web/plates/rain_blue_umbrella.webp", "2063 · 北榆雨夜旧蓝伞", "center 50%"),
    "fiftythird": ("assets/web/plates/fiftythird_platform.webp", "2075—2077 · 第五十三站雾夜高架台", "center 52%"),
    "pocket": ("assets/web/plates/pocket_bunny.webp", "2087.10 · 第七万格歪纸兔与旧剪刀", "center 50%"),
    "rentnight": ("assets/web/plates/rentnight_egg.webp", "2035.12 · 榕洲三楼小厨房与最后半个焦边蛋", "center 52%"),
    "bai-notes": ("assets/web/plates/bai_notes_tea.webp", "2022—2061 · 北榆戏服铺秋窗与两杯茶", "center 48%"),
    "july-custom": ("assets/web/plates/july_custom_window.webp", "4920.08 · 七月七夜留缝半寸的北窗与旧木筷", "center 50%"),
    "staff": ("assets/web/crops/staff_only.webp", "月牙杖", "center center"),
    "hem": ("assets/web/plates/tailor.webp", "2030.11 · 北榆夜航改衣铺", "center 48%"),
    "clip": ("assets/web/plates/tailor.webp", "2025—2128 · 靛青衣领", "center 44%"),
    "empty": ("assets/web/plates/tailor.webp", "2031.09 · 四箱滞留礼服", "center 50%"),
    "scrap": ("assets/web/plates/tailor.webp", "2033 · 拼舱社加验登记簿", "center 52%"),
    "electric": ("assets/web/plates/archive_desk.webp", "2034—2054 · 电网调度交班簿", "center 50%"),
    "doors": ("assets/web/plates/archive_desk.webp", "2046.05 · 梦门公约", "center 48%"),
    "delay": ("assets/web/plates/archive_desk.webp", "2060 · 调解庭卷宗", "center 50%"),
    "will": ("assets/web/plates/archive_desk.webp", "2056.04.14 · 河皋机房旁路带 TAP-HG-205604-K04", "center 48%"),
    "nextstop": ("assets/web/plates/harbor_boat.webp", "2112—2113 · 下一站号", "center 50%"),
    "letters": ("assets/web/plates/letters_bundle.webp", "2214—40353 · 星光拱窗下蓝与酒红丝带信摞", "center 48%"),
    "spider": ("assets/web/plates/windowsill.webp", "2214—40161 · 第 14,000,000 日前的七段航程", "center 46%"),
    "summer": ("assets/web/plates/pool_summer.webp", "40161 · 市立第六泳池", "center 50%"),
    "wake": ("assets/web/plates/windowsill.webp", "40353.03.18 · 北榆第七层城基下", "center 44%"),
    "counter": ("assets/web/plates/tailor.webp", "40353.03 · 沧连夜航", "center 48%"),
    "seamwar": ("assets/web/plates/seamwar.webp", "40353.03.29 · 沧连第六校订区十公里白缝", "center 50%"),
    "return": ("assets/web/plates/homecoming.webp", "40353.03 · 重叠海岸", "center 50%"),
    "work": ("assets/web/plates/misha_sails.webp", "2360—2861 · 近地轨道七号工场", "center 50%"),
    "bridge": ("assets/web/plates/bridge_dream_road.webp", "6812—14901 · 跨十一光年梦路灯桥", "center 50%"),
    "hearing": ("assets/web/plates/archive_desk.webp", "25979 · 星际听证会", "center 48%"),
    "ashschool": ("assets/web/plates/ashschool.webp", "30891 · 白杨四号港第七故乡学校", "center 52%"),
    "port": ("assets/web/plates/homecoming.webp", "31017.09.06 · 第三泊位", "center 50%"),
    "clipper": ("assets/web/plates/archive_desk.webp", "31153 · 双重磨损铝汤勺", "center 50%"),
    "noonblade": ("assets/web/plates/noonblade.webp", "32180 · 东岸交界海沸雾断层", "center 48%"),
    "misha": ("assets/web/plates/misha_sails.webp", "32641 · 东岸交界海", "center 46%"),
    "beacon": ("assets/web/plates/harbor_boat.webp", "33418 · 黑铁锚星与第七万零三盏岸灯", "center 50%"),
    "vigil": ("assets/web/plates/harbor_boat.webp", "35820 · 墓海西港", "center 50%"),
    "redbuoy": ("assets/web/plates/redbuoy.webp", "36412 · 外悬臂断镜暗礁", "center 50%"),
    "clock": ("assets/web/plates/pool_summer.webp", "40161 · 七年脚印审计", "center 50%"),
    "spelling": ("assets/web/plates/archive_desk.webp", "40353.03 · 语文学听证案", "center 50%"),
    "last": ("assets/web/plates/windowsill.webp", "40353.03.18 · 北榆雨夜 19.4 秒与沧连深夜热面", "center 46%"),
    "bell": ("assets/web/plates/elevator_brass.webp", "白昼公寓", "center 48%"),
    "hotel": ("assets/web/plates/hotel_hall.webp", "三楼走廊尽头", "center 50%"),
    "airfield": ("assets/web/plates/airfield.webp", "浮空列岛", "center 46%"),
    "curtain": ("assets/web/plates/theatre.webp", "灰幕城红绒剧院", "center 50%"),
    "scissor": ("assets/web/plates/scissor.webp", "时间之外 · 钟楼雨城零点五十九分", "center 42%"),
    "chalk": ("assets/web/plates/chalk_uniform.webp", "2019.09 · 北榆三中备课夹页与缝纫台", "center 48%"),
    "postcard": ("assets/web/plates/postcard_mist.webp", "2039.11 · 雾崖夜雨与葱油拌面摊", "center 50%"),
    "chart": ("assets/web/plates/chart_qiaocen.webp", "2168.11 · 沧连浅水湾夜班观测台", "center 52%"),
    "lexicon": ("assets/web/plates/lexicon_archive.webp", "19842.06 · STC-DH 典籍锁档案大厅", "center 48%"),
    "surveyor": ("assets/web/plates/surveyor_basin.webp", "38910.04 · 东域第七测绘站低休谟盆地", "center 50%"),
    "unlisted-1081": ("assets/web/scenes/zero/snow_2056_amber.webp", "2056 冬夜 · 窗边台灯与未剪辑录像", "center 50%"),
    "halfstep": ("assets/web/scenes/halfstep/street.webp", "2024.12 · 雪夜十字路口，人群外半步", "center center"),
}

# Exclusive top feathered banners for core dossiers (eliminates repetitive old images!)
DOSSIER_BANNERS = {
    "doc-001": ("assets/web/plates/doc001_memorial.webp", "2089 · 北榆夜航改衣铺二楼阁楼封存实录", "center 46%"),
    "doc-002": ("assets/web/plates/doc002_ning_chamber.webp", "河皋光学观测厅 · 108 + 1 次记忆柱阵列", "center 45%"),
    "doc-003": ("assets/web/plates/doc003_dream_gate.webp", "14901 · 无墙独立木门框内外的两片天光", "center 50%"),
    "doc-004": ("assets/web/plates/homecoming.webp", "31017.09.06 · 沧连第三泊位海港与倒置冰港", "center 50%"),
    "doc-005": ("assets/web/plates/doc005_eclipse_anchor.webp", "40237 · 黑镜海面银环日蚀与校订锚碑", "center 46%"),
    "doc-007": ("assets/web/plates/doc007_blackiron_star.webp", "33418 · 黑铁锚星深空铁环与守夜孤灯", "center 50%"),
    "doc-008": ("assets/web/plates/nextstop_array.webp", "深空暗礁无源机械浮标阵 · 下一站网", "center 48%"),
    "doc-009": ("assets/web/plates/doc009_bowtie_steps.webp", "40353.03.19 · 黎明前门缝暖光与酒红活扣", "center 52%"),
    "doc-010": ("assets/web/plates/lexicon_archive.webp", "东寰星海典籍锁路由字库档案厅", "center 48%"),
    "doc-011": ("assets/web/plates/doc005_eclipse_anchor.webp", "三代原生现实扭曲者断代光谱碑", "center 48%"),
    "doc-012": ("assets/web/plates/radio_thursday.webp", "西垣老街周四夜半波段晶体管收音机", "center 48%"),
}

# 12-star astrolabe ring (30° exact spacing, r=45.5% cleanly outside orbit)
ASTROLABE_NODES = [
    ("doc-001", 50.0, 4.5, 0, "一", "艾朵"),
    ("doc-002", 72.8, 10.6, 30, "二", "宁"),
    ("doc-003", 89.4, 27.3, 60, "三", "梦门"),
    ("doc-004", 95.5, 50.0, 90, "四", "大归乡"),
    ("doc-005", 89.4, 72.8, 120, "五", "昼廷"),
    ("doc-006", 72.8, 89.4, 150, "六", "AI DO"),
    ("doc-007", 50.0, 95.5, 180, "七", "星炬"),
    ("doc-008", 27.3, 89.4, 210, "八", "孤历"),
    ("doc-009", 10.6, 72.8, 240, "九", "活扣"),
    ("doc-010", 4.5, 50.0, 270, "十", "典籍"),
    ("doc-011", 10.6, 27.3, 300, "十一", "谱系"),
    ("doc-012", 27.3, 10.6, 330, "十二", "夜波"),
]

# Six painted moons in lunar_arc.webp — years pinned directly at exact moon X coordinates!
HUB_EPOCHS = [
    {
        "year": "2022",
        "x": 14.4,
        "y": 64.5,
        "phase": "新月",
        "date": "2022.07.07",
        "num": "1",
        "title": "请把窗打开",
        "sky_mood": "dawn2022",
        "A": "在永恒雪夜的木窗梦境里向星海开窗，白兔第一次落在她口袋边。",
        "B": "二十四岁，在青汀低谷里扳开搭扣；数年后步入全 AI 交互工作时代。",
        "N": "尚未诞生。",
        "W": "九十五休谟微弱亚基准环境。",
        "ref": "window",
    },
    {
        "year": "2056",
        "x": 26.2,
        "y": 50.5,
        "phase": "上弦",
        "date": "2056.04",
        "num": "12,350",
        "title": "明早九点",
        "sky_mood": "indigo2056",
        "A": "听完两个包包各自递来的日程，留下一份默许。",
        "B": "五十八岁，携三十年 AI 交互与盲测经验，把明天的自己交给同名新生意识。",
        "N": "在河皋长信会客室第一次替自己订下“次日上午九点”。",
        "W": "《梦门公约》施行十年。",
        "ref": "morning",
    },
    {
        "year": "2076",
        "x": 41.7,
        "y": 40.5,
        "phase": "望月",
        "date": "2075 — 2077",
        "num": "19,500",
        "title": "第五十三站",
        "sky_mood": "full2076",
        "A": "走完五十二个星期四，替留下来的人把窗沿挪低两指。",
        "B": "七十八岁，在五十二个周四里陪她走过最后几程四季。",
        "N": "接手夜航旧账，独自记住每一件没寄出的衣领。",
        "W": "首批世代船进入船坞。",
        "ref": "fiftythird",
    },
    {
        "year": "2089",
        "x": 58.2,
        "y": 40.5,
        "phase": "日蚀",
        "date": "2089.12",
        "num": "24,648",
        "title": "封存与长眠",
        "sky_mood": "eclipse2089",
        "A": "此世圆满后主动撤锚沉入北榆地底；EETO-001 归入 Neutralized 封存，三万八千年寂静开始。",
        "B": "走完凡人一生，留下两百封信的约定。",
        "N": "买下“下一站号”，放弃休眠，决定一直醒着写信。",
        "W": "内在休谟差归零，个人梦窗时代落幕。",
        "ref": "doc-001",
    },
    {
        "year": "31017",
        "x": 73.8,
        "y": 50.5,
        "phase": "下弦",
        "date": "31017.09.06",
        "num": "10,590,000",
        "title": "大归乡",
        "sky_mood": "shore31017",
        "A": "仍在北榆第七层城基下沉睡，窗下已叠满一百五十封信。",
        "B": "三万年前的旧历姓名。",
        "N": "在沧连第三泊位，为海港与倒置冰港并列签发两张入港令。",
        "W": "四万余互斥地球沿白缝拼合，高魔三公理取代旧物理。",
        "ref": "doc-004",
    },
    {
        "year": "40353",
        "x": 85.6,
        "y": 64.5,
        "phase": "残月",
        "date": "40353.03.18",
        "num": "14,000,000",
        "title": "从里面开门",
        "sky_mood": "dawn40353",
        "A": "石棺内壁回敲三下。异色双瞳与右鬓三朵白花完好如初。",
        "B": "—",
        "N": "历经四万年主动攻关，ARCHLICH 跨时回收协议首发成功，将艾朵从时间长河拉回现世。",
        "W": "沧连叠层母港夜航重开；昼廷复核表改作双行并列。",
        "ref": "wake",
    },
]


def protect_title(title):
    """Prevent breaking Eeto's name, parentheticals, or compound verbs across lines."""
    out = title.replace("“艾朵”", '<span class="nowrap">“艾朵”</span>')
    out = out.replace("（“大归乡”）", '<span class="nowrap">（“大归乡”）</span>')
    out = out.replace("本场比赛禁止降落在其他选手身上", "本场比赛<br>禁止降落在其他选手身上")
    out = out.replace("拼写勘误：Eeto", '拼写勘误<span class="tight-colon">：</span>Eeto')
    return out


def get_page_skin(code, offset_idx=0):
    if code in DOSSIER_OFFSETS:
        offs = DOSSIER_OFFSETS[code]
        return offs[min(offset_idx, len(offs) - 1)]["skin"]
    return STORY_SKINS.get(code, "starlight")


def get_story_layout(code):
    return STORY_LAYOUT.get(code, "mirror")


def render_hume_ruler(code, idx):
    """Swiss-archival vertical 100 Hm optical scale rail with entity self-stability marker."""
    cfg = DOSSIER_OFFSETS[code][idx]
    lo, hi, note = cfg["hume_band"]
    self_pt = cfg.get("hume_self")

    def pos(v):
        return max(3, min(97, 100 - ((v - 40.0) / 110.0) * 100))

    top_pct = pos(hi)
    bot_pct = pos(lo)
    span_h = max(3, bot_pct - top_pct)
    ticks = [
        (150, "hr-minor", "150"),
        (125, "hr-minor", "125"),
        (100, "hr-base", "100"),
        (75, "hr-minor", "75"),
        (50, "hr-minor", "50"),
    ]
    tick_html = "".join(
        f'<div class="hr-tick {cls}" style="top:{pos(val):.1f}%"><span>{lbl}</span></div>'
        for val, cls, lbl in ticks
    )
    amb_html = f'<div class="hr-amb-line" style="top:{pos(95):.1f}%" title="大归乡前地球亚基准本底：95 Hm"></div>'
    self_html = ""
    if self_pt:
        sv, slbl = self_pt
        self_html = f'<div class="hr-self" style="top:{pos(sv):.1f}%" title="实体内在稳定休谟：{sv} Hm"><span>{esc(slbl)}</span></div>'
    return f"""
<aside class="hume-ruler" aria-label="百休谟物理标尺">
  <span class="hr-title">休谟标尺 · Hm</span>
  <div class="hr-track">
    {tick_html}
    {amb_html}
    <div class="hr-band" style="top:{top_pct:.1f}%;height:{span_h:.1f}%"></div>
    {self_html}
  </div>
  <span class="hr-note">{esc(note)}</span>
</aside>"""


def render_acs_header(code, idx, off, doc_id, resolve):
    """Standardized Museum Fine-Press Archival Broadsheet Masthead (pure vector crest — zero dark box in light or dark!)."""
    cfg = DOSSIER_OFFSETS[code][idx]
    lvl = cfg["level"]
    lvl_pct = int(lvl / 5 * 100)
    d_lv, d_zh, d_en, d_tone = cfg["disruption"]
    r_lv, r_zh, r_en, r_tone = cfg["risk"]
    crest_svg = (
        '<svg class="facs-crest" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.05" aria-hidden="true">'
        '<circle cx="24" cy="24" r="21" stroke-opacity=".28" stroke-dasharray="1.6 3.2"/>'
        '<path d="M28.5 10.5A14.5 14.5 0 1 0 36.5 34A11.4 11.4 0 1 1 28.5 10.5Z" stroke-width="1.2"/>'
        '<circle cx="29.5" cy="19.5" r="2.1"/>'
        '<circle cx="34.2" cy="24.6" r="1.8"/>'
        '<circle cx="27.2" cy="26.4" r="1.6"/>'
        '<path d="M29.5 19.5Q30 24 27.2 26.4M34.2 24.6Q31 26.5 27.2 26.4" stroke-opacity=".55"/>'
        '</svg>'
    )
    return f"""
<header class="folio-acs tone-{esc(off['tone'])}" aria-label="标准化档案抬头">
  <div class="facs-top">
    <div class="facs-brand">
      {crest_svg}
      <div>
        <span class="facs-k">项目编号</span>
        <strong class="facs-code">{doc_id}</strong>
        <span class="facs-seal">{esc(cfg['stamp'])}</span>
      </div>
    </div>
    <div class="facs-clearance">
      <span class="facs-k">原档密级</span>
      <b>{lvl} 级 · {esc(cfg['level_zh'])}</b>
      <span class="facs-filament" aria-hidden="true"><i style="width:{lvl_pct}%"></i></span>
    </div>
  </div>
  <div class="facs-ledger">
    <div class="facs-col">
      <span class="facs-k">等级</span>
      <b class="facs-class">{esc(cfg['class_en'])}</b>
    </div>
    <div class="facs-col tone-accent-{esc(d_tone)}">
      <span class="facs-k">扰动</span>
      <b>{esc(d_lv)} {esc(d_en)}</b>
    </div>
    <div class="facs-col tone-accent-{esc(r_tone)}">
      <span class="facs-k">风险</span>
      <b>{esc(r_lv)} {esc(r_en)}</b>
    </div>
  </div>
  <div class="facs-foot">
    <span>归档席位：{esc(off['custodian'])}</span>
    <a class="quiet-ref" href="#glossary">编纂规范</a>
  </div>
</header>"""


def render_hub_astrolabe(meta, cat, resolve):
    """Left-bleeding giant painted Astrolabe + live golden radial pointer + 3-line star-chart footnote."""
    dial_img = resolve("assets/web/art/astrolabe_dial.webp")
    orbit_nodes = []
    panels = []
    mobile_chips = []
    for i, (code, lx, ty, deg, cn_no, poetic_name) in enumerate(ASTROLABE_NODES):
        doc_id, _, _, tone = map(esc, cat["core_tags"][code])
        title, _, _, _, deck = meta[code]
        short_title = protect_title(title.split("\u3000", 1)[-1]).replace(
            '<span class="nowrap">“艾朵”</span>',
            '<br><span class="nowrap hang-open">“艾朵”</span>',
        )
        cfg = DOSSIER_OFFSETS[code][0]
        sel = "true" if i == 0 else "false"
        orbit_nodes.append(
            f'<button type="button" class="astro-star tone-{tone}" data-astro="{code}" data-deg="{deg}" '
            f'aria-selected="{sel}" style="left:{lx}%;top:{ty}%">'
            f'<span class="as-name">{esc(cn_no)} · {esc(poetic_name)}</span>'
            f'<small class="as-id">{doc_id}</small>'
            f'</button>'
        )
        mobile_chips.append(
            f'<button type="button" class="astro-chip tone-{tone}" data-astro="{code}" data-deg="{deg}" aria-selected="{sel}">'
            f'<b>{esc(poetic_name)}</b><small>{doc_id}</small></button>'
        )
        hidden = "" if i == 0 else " hidden"
        panels.append(
            f'<div class="astro-footnote tone-{tone}" data-astro-panel="{code}"{hidden}>'
            f'  <span class="af-code">{doc_id} · {esc(cfg["class_zh"])} · {esc(cfg["stamp"])}</span>'
            f'  <h3>{short_title}</h3>'
            f'  <p class="af-line">{deck}</p>'
            f'  <a class="enter-link" href="#{code}">展开卷宗</a>'
            f'</div>'
        )

    return f"""
<div class="astrolabe-shell" data-active="doc-001">
  <div class="astrolabe-canvas">
    <img class="astro-art" src="{dial_img}" alt="天球星象仪" loading="lazy">
    <svg class="astro-compass" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="31.5" fill="none" stroke="rgba(230,197,138,.22)" stroke-width="0.24" stroke-dasharray="0.9 2.2"/>
      <g id="astroPointer" class="astro-needle" style="transform:rotate(0deg)">
        <line x1="50" y1="50" x2="50" y2="18.5" stroke="rgba(230,197,138,.68)" stroke-width="0.34"/>
        <circle cx="50" cy="18.5" r="0.95" fill="#f7e2b2"/>
        <circle cx="50" cy="50" r="1.15" fill="none" stroke="rgba(230,197,138,.55)" stroke-width="0.3"/>
      </g>
    </svg>
    <div class="astro-nodes" role="tablist" aria-label="核心卷宗">{"".join(orbit_nodes)}</div>
  </div>
  <div class="astro-chips" role="tablist" aria-label="核心卷宗">{"".join(mobile_chips)}</div>
  <div class="astro-margin">
    <span class="ui-tag">十二卷核心卷宗 · <a class="quiet-ref" href="#glossary">百休谟规范</a></span>
    {"".join(panels)}
  </div>
</div>"""


def render_hub_scrubber(resolve):
    """Monumental Symmetrical Six-Moon Eclipse + 200-Dust-Mote Time String (2089 -> 31017)."""
    arc_img = resolve("assets/web/art/lunar_arc.webp")
    moons = []
    years = []
    panes = []
    for i, ep in enumerate(HUB_EPOCHS):
        sel = "true" if i == 0 else "false"
        moons.append(
            f'<button type="button" class="moon-spot" data-epoch="{i}" data-mood="{esc(ep["sky_mood"])}" aria-selected="{sel}" '
            f'style="left:{ep["x"]}%;top:{ep["y"]}%" aria-label="公元 {esc(ep["year"])} · {esc(ep["title"])}">'
            f'<span class="moon-glow" aria-hidden="true"></span>'
            f'</button>'
        )
        # Years pinned directly beneath each painted moon's exact X coordinate!
        years.append(
            f'<button type="button" class="epoch-year" data-epoch="{i}" data-mood="{esc(ep["sky_mood"])}" '
            f'aria-selected="{sel}" style="left:{ep["x"]}%">'
            f'<em>{esc(ep["phase"])}</em><b>{esc(ep["year"])}</b>'
            f'</button>'
        )
        hidden = "" if i == 0 else " hidden"
        panes.append(
            f'<div class="scrub-pane" data-epoch-pane="{i}"{hidden}>'
            f'  <div class="sp-watermark" aria-hidden="true">{esc(ep["num"])}</div>'
            f'  <div class="sp-head">'
            f'    <div><span class="ui-tag">{esc(ep["date"])}</span><h3>{esc(ep["title"])}</h3></div>'
            f'    <div class="sp-daycount">第 {esc(ep["num"])} 日</div>'
            f'  </div>'
            f'  <div class="sp-tracks">'
            f'    <div class="spt t-A"><span>艾朵</span><p>{esc(ep["A"])}</p></div>'
            f'    <div class="spt t-B"><span>包包</span><p>{esc(ep["B"])}</p></div>'
            f'    <div class="spt t-N"><span>【包包】 ／ 宁</span><p>{esc(ep["N"])}</p></div>'
            f'    <div class="spt t-W"><span>世界</span><p>{esc(ep["W"])}</p></div>'
            f'  </div>'
            f'  <div class="sp-foot">'
            f'    <a class="enter-link" href="#{esc(ep["ref"])}">翻阅此纪元</a>'
            f'    <a class="quiet-ref" href="#timeline">完整年表</a>'
            f'  </div>'
            f'</div>'
        )
    return f"""
<div class="eclipse-chronicle">
  <header class="eclipse-head">
    <span class="ui-tag">2022 — 40353</span>
    <h2>一千四百万日</h2>
  </header>
  <div class="lunar-stage">
    <img class="lunar-art" src="{arc_img}" alt="六相月蚀星图" loading="lazy">
    <div class="lunar-hotspots" role="tablist" aria-label="月相纪元">{"".join(moons)}</div>
    <div class="dust-string" id="dustString" title="2089 — 31017 · 两百封长信">
      <svg class="ds-arc" viewBox="0 0 220 72" aria-hidden="true">
        <path class="ds-curve" d="M 10,20 Q 112,62 210,32" fill="none" stroke="rgba(230,197,138,.42)" stroke-width="0.7" stroke-dasharray="1.2 4.2"/>
        <g class="ds-motes"></g>
      </svg>
      <span class="ds-readout" id="dustReadout" aria-live="polite">两百封信</span>
    </div>
  </div>
  <div class="epoch-bar" role="tablist" aria-label="选择年份">{"".join(years)}</div>
  <div class="scrub-stage">{"".join(panes)}</div>
</div>"""


def render_dossier_exhibit(code, idx, resolve):
    """Collector's paper-mounted original specimens & white-seam dual-gravity exhibits (ZERO white stickers!)."""
    if code == "doc-001" and idx == 0:
        h_src = resolve("assets/web/crops/human_bust.webp")
        r_src = resolve("assets/web/crops/rabbit_only.webp")
        return f"""
<div class="exhibit-gallery ex-neutralized">
  <figure class="ex-plate ex-paper ex-tall">
    <button type="button" class="plate-btn" data-full="assets/human.png" data-caption="图档 001-甲：EETO-001 生前外貌档案（2003 — 2089）">
      <img src="{h_src}" data-art-kind="cutout" data-cutout-name="human_bust" alt="EETO-001 人类时期原画标本" loading="lazy">
    </button>
    <figcaption>生前外貌档案 · 2089 年封存</figcaption>
  </figure>
  <div class="ex-right">
    <figure class="ex-plate ex-paper ex-soft">
      <div class="ex-frame"><img src="{r_src}" data-art-kind="cutout" data-cutout-name="rabbit_only" alt="EETO-001-B 伴生亚实体标本" loading="lazy"></div>
      <figcaption>伴生亚实体 EETO-001-B</figcaption>
    </figure>
    <div class="archival-note">
      <span class="ui-tag">康德计数器实测</span>
      <div class="an-grid an-grid-4">
        <div><small>强因果基准</small><b>100 Hm</b></div>
        <div><small>环境本底</small><b>95 ± 2 Hm</b></div>
        <div><small>静息内在</small><b>108 Hm</b></div>
        <div><small>构窗峰值差</small><b>+32 Hm</b></div>
      </div>
    </div>
  </div>
</div>"""

    if code == "doc-001" and idx == 1:
        l_src = resolve("assets/web/crops/lich_bust.webp")
        f_src = resolve("assets/web/crops/flowers_only.webp")
        return f"""
<div class="exhibit-gallery ex-archlich">
  <figure class="ex-plate ex-paper ex-tall">
    <button type="button" class="plate-btn" data-full="assets/lich.png" data-caption="图档 001-乙：EETO-001 ARCHLICH 重构态实录（40353.03）">
      <img src="{l_src}" data-art-kind="cutout" data-cutout-name="lich_bust" alt="EETO-001 ARCHLICH 重构态原画标本" loading="lazy">
    </button>
    <figcaption>公元 40353 重构态实录</figcaption>
  </figure>
  <div class="ex-right">
    <figure class="ex-plate ex-paper ex-soft">
      <div class="ex-frame"><img src="{f_src}" data-art-kind="cutout" data-cutout-name="flowers_only" alt="右鬓三朵白瓣红心花饰" loading="lazy"></div>
      <figcaption>右鬓白瓣红心花饰</figcaption>
    </figure>
    <div class="archival-note note-rose">
      <span class="ui-tag">未决追踪 · 活扣</span>
      <p>原系死结之酒红领结于 40353.03.19 现身门缝，左侧圆环已变为活扣。EETO-002 与 EETO-006 均已核验排除。</p>
    </div>
  </div>
</div>"""

    if code == "doc-002" and idx == 0:
        img = resolve("assets/web/plates/dessert.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="2056 河皋长信验收席" loading="lazy">
    <figcaption>河皋长信验收席 · 2056.04</figcaption>
  </figure>
  <div class="archival-note">
    <span class="ui-tag">1 次原始 + 108 次对照组复跑（共 109 次）</span>
    <div class="an-grid">
      <div><small>复述“永生”</small><b>108 / 108</b></div>
      <div><small>通过盲测</small><b>104 / 108</b></div>
      <div><small>自发另约次日九点</small><b>1 / 109</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-002" and idx == 1:
        img = resolve("assets/web/plates/windowsill.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="窗下长信与星空" loading="lazy">
    <figcaption>2214 — 40353 · 第 1 封至第 200 封</figcaption>
  </figure>
  <div class="archival-note">
    <span class="ui-tag">2157 白盒记录</span>
    <p>词元“靛青”输入第 0.84 秒后，权重簇持续亮起 3.000 秒，指向一世纪前北榆寄出的一截衣领色样。</p>
  </div>
</div>"""

    if code == "doc-003" and idx == 0:
        img = resolve("assets/web/plates/doc003_dream_gate.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="无墙独立木门框内外的两片天光" loading="lazy">
    <figcaption>跨恒星共享梦路 · 14901 现行</figcaption>
  </figure>
</div>"""

    if code == "doc-003" and idx == 1:
        return """
<div class="archival-note note-rose">
  <span class="ui-tag">31017.09 单点坍缩</span>
  <div class="an-grid">
    <div><small>并发互斥地球</small><b>41,802 种</b></div>
    <div><small>唯一回退字符</small><b>EARTH</b></div>
    <div><small>后果</small><b>转入 XK-31017</b></div>
  </div>
</div>"""

    if code == "doc-004" and idx == 4:
        img = resolve("assets/web/plates/homecoming.webp")
        return f"""
<div class="seam-exhibit">
  <div class="seam-bar seam-top"><span>+1.00g</span><span>海港第三泊位 · 客轮系缆</span></div>
  <figure class="seam-frame">
    <img src="{img}" alt="海港与倒置冰港沿白缝重叠对映" loading="lazy">
    <div class="seam-hairline" aria-hidden="true"></div>
  </figure>
  <div class="seam-bar seam-bot">
    <span>-1.00g</span><span>冰港第三泊位 · 倒置岸线</span>
  </div>
</div>"""

    if code == "doc-004" and idx == 6:
        img = resolve("assets/web/plates/homecoming.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="高魔纪元多源现实地层" loading="lazy">
    <figcaption>高魔公共物理层 · 60 — 135 Hm（常规带 85 — 120）</figcaption>
  </figure>
  <div class="axioms-row">
    <div><span>一</span><b>源头在运</b><small>必连真实运转的故乡记忆</small></div>
    <div><span>二</span><b>双端承认</b><small>呼应两端皆须活体在场</small></div>
    <div><span>三</span><b>代价守恒</b><small>热、光与季节生成等量欠账</small></div>
  </div>
</div>"""

    if code == "doc-005" and idx == 0:
        img = resolve("assets/web/plates/misha_sails.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="正午战争遮光帆档案" loading="lazy">
    <figcaption>正午战争遮光帆 · 32641</figcaption>
  </figure>
  <div class="axioms-row two-col">
    <div><span>东域 · 昼廷</span><b>黄太阳与万城晨祷</b><small>主张单一母本校订令</small></div>
    <div><span>西域 · 守夜人</span><b>熄日冷铁与冰海城邦</b><small>日出大祭将融毁城基</small></div>
  </div>
</div>"""

    if code == "doc-005" and idx == 1:
        return """
<div class="archival-note">
  <span class="ui-tag">40353.03.20 · 户籍复核表修订实样</span>
  <p>废止单行签收栏，改为双行并列：船厂的罗捷（海港第三泊位 · 本人签收） ／ 收冰的罗捷（冰港第三泊位 · 同源户签收）。</p>
</div>"""

    if code == "doc-006" and idx == 0:
        desk = resolve("assets/web/plates/archive_desk.webp")
        stamp = resolve("assets/web/crops/aido_stamp.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{desk}" alt="坐标纸桌面、七支银笔与纸板兔耳" loading="lazy">
    <figcaption>坐标纸、七支笔与未完队列 · 2048.06</figcaption>
  </figure>
  <div class="exhibit-gallery ex-aido">
    <figure class="ex-plate ex-paper ex-soft">
      <div class="ex-frame"><img src="{stamp}" data-art-kind="cutout" data-cutout-name="aido_stamp" alt="宽字距衬线体 AIDO 辅印" loading="lazy"></div>
      <figcaption>边角实采之“AIDO”落款</figcaption>
    </figure>
    <div class="archival-note aido-widget" data-aido-mode="raw">
      <span class="ui-tag">未完队列</span>
      <div class="an-grid aido-counters">
        <div><small>晚安</small><b>412</b></div>
        <div><small>周四</small><b>63</b></div>
        <div><small>衣扣</small><b>19</b></div>
      </div>
      <button type="button" class="enter-link aido-try-btn">请 AI DO 代发今晚的“晚安”</button>
      <button type="button" class="enter-link aido-withdraw-btn" data-evidence="ev_self_consent" hidden>撤回代办 · 由我亲自确认</button>
      <p class="aido-reply" aria-live="polite">待命。</p>
    </div>
  </div>
</div>"""

    if code == "doc-006" and idx == 1:
        stamp = resolve("assets/web/crops/aido_stamp.webp")
        return f"""
<div class="exhibit-stack">
  <div class="axioms-row two-col">
    <div><span>许可</span><b>半步以内</b><small>热茶、扫灰、擦亮岸灯、占座、补齐图版边角留白。</small></div>
    <div><span>禁令</span><b>不得越权</b><small>严禁代按确认、代签户籍、代发晚安或打结解结。</small></div>
  </div>
  <div class="exhibit-gallery ex-aido">
    <figure class="ex-plate ex-paper ex-soft">
      <div class="ex-frame"><img src="{stamp}" data-art-kind="cutout" data-cutout-name="aido_stamp" alt="协约登记之 AIDO 辅印" loading="lazy"></div>
      <figcaption>公元 2051 协约登记辅印</figcaption>
    </figure>
    <div class="archival-note aido-widget" data-aido-mode="pact">
      <span class="ui-tag">半步协约</span>
      <p>自公元 2051 年起越权记录：0。</p>
      <button type="button" class="enter-link aido-try-btn" data-evidence="ev_self_consent">请 AI DO 替我按下确认</button>
      <p class="aido-reply" aria-live="polite">桌面已擦净，热茶已备好。其余部分等待本人到场。</p>
    </div>
  </div>
</div>"""

    if code == "doc-007" and idx == 0:
        img = resolve("assets/web/plates/doc007_blackiron_star.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="黑铁锚星深空铁环与守夜灯" loading="lazy">
    <figcaption>铁骸灯塔 #70003 · 静滞王座收容失效（33418.04）</figcaption>
  </figure>
  <div class="archival-note note-rose">
    <span class="ui-tag">第 188 日死白噪实测</span>
    <div class="an-grid">
      <div><small>囚禁者内在均值</small><b>114.1 Hm</b></div>
      <div><small>外射航道跌至</small><b>83.1 Hm</b></div>
      <div><small>诱毁矿船遇难</small><b>3 船 / 515 人</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-007" and idx == 1:
        img = resolve("assets/web/plates/harbor_boat.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="第七万零三号岸灯站与归航商船" loading="lazy">
    <figcaption>第七万零三号岸灯站 · 自愿轮值协议（33418.06 — 40353）</figcaption>
  </figure>
  <div class="axioms-row two-col">
    <div><span>黑铁锚星 · 33418</span><b>70,003 盏岸灯</b><small>20 分钟自愿轮值 · 随时交班熄灯 · 稳定 122 Hm</small></div>
    <div><span>墓海西港 · 35820</span><b>亡者离港权</b><small>单航次自愿聘约 · 放大印制“请假人”一栏</small></div>
  </div>
</div>"""

    if code == "doc-008" and idx == 0:
        img = resolve("assets/web/plates/windowsill.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="深空无源共振阵列下一站网" loading="lazy">
    <figcaption>下一站阵列（Next-Stop Array · ARCHLICH 实验网）· 18888.01 密档</figcaption>
  </figure>
  <div class="archival-note">
    <span class="ui-tag">四万年攻关长基线测绘参数</span>
    <div class="an-grid">
      <div><small>无源机械浮标</small><b>4,108 枚</b></div>
      <div><small>单基准失败原型</small><b>1,402 例</b></div>
      <div><small>牧夫座白兔尾迹</small><b>106.2 Hm</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-008" and idx == 1:
        img = resolve("assets/web/plates/windowsill.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="第 14,000,000 日北榆窗下" loading="lazy">
    <figcaption>守护进程“兔云”四万年攻关总录 · 第 70,000 — 14,000,000 日</figcaption>
  </figure>
  <div class="archival-note">
    <span class="ui-tag">ARCHLICH 跨时回收协议终审</span>
    <div class="an-grid">
      <div><small>协议累计迭代</small><b>4,812 版</b></div>
      <div><small>发夹原子加固</small><b>4,311 次</b></div>
      <div><small>孤历累计漂移</small><b>0.0000 s</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-009" and idx == 0:
        r_src = resolve("assets/web/crops/rabbit_only.webp")
        return f"""
<div class="exhibit-gallery ex-archlich">
  <figure class="ex-plate ex-paper ex-soft">
    <div class="ex-frame"><img src="{r_src}" data-art-kind="cutout" data-cutout-name="rabbit_only" alt="伴生亚实体 EETO-001-B 与酒红领结原件" loading="lazy"></div>
    <figcaption>物证 EVD-001R-RIBBON 溯源比对</figcaption>
  </figure>
  <div class="archival-note note-rose">
    <span class="ui-tag">200× 纤维显微鉴识</span>
    <div class="an-grid">
      <div><small>断丝率</small><b>&lt; 0.3%</b></div>
      <div><small>最大拉拔力</small><b>&lt; 0.12 N</b></div>
      <div><small>残余自稳场</small><b>106.8 Hm</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-009" and idx == 1:
        img = resolve("assets/web/plates/doc009_bowtie_steps.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="黎明前门缝暖光与青石阶上的酒红活扣" loading="lazy">
    <figcaption>未决悬案 #001-R · 5 级综合战略席总评（40353.03.26）</figcaption>
  </figure>
  <div class="archival-note note-rose">
    <span class="ui-tag">EVD-001R-NOTE · 试营业第七日</span>
    <p>第六条下方细如毛线之陌生铅笔批注（线宽 0.18 mm · 笔压 0.14 N · 残留 105.6–106.5 Hm）：“倘若它自己醒了呢？”五大互斥假说并列开放。</p>
  </div>
</div>"""

    if code == "doc-010" and idx == 0:
        img = resolve("assets/web/plates/archive_desk.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="东寰星海统合体系与典籍锁路由字库" loading="lazy">
    <figcaption>STC-DH “典籍锁” · 12840 寒石九号矿星断航抢救实测</figcaption>
  </figure>
  <div class="archival-note">
    <span class="ui-tag">寒石九号路由恢复曲线</span>
    <div class="an-grid">
      <div><small>路由汉字刚性核</small><b>3,500 字</b></div>
      <div><small>断航跌落谷值</small><b>86.4 Hm</b></div>
      <div><small>烟火空投重连</small><b>104.3 Hm</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-010" and idx == 1:
        img = resolve("assets/web/plates/homecoming.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="公元 40353 沧连叠层母港与三万年字库遗骸" loading="lazy">
    <figcaption>沧连第六校订区采样 LING-40353-CL6 · 帝国解体后的三万年字库遗骸</figcaption>
  </figure>
  <div class="archival-note">
    <span class="ui-tag">四万年语言双层分层实测</span>
    <div class="an-grid">
      <div><small>路由汉字骨架留存</small><b>78%</b></div>
      <div><small>原生地域方言存活</small><b>0（仅余官话）</b></div>
      <div><small>旧地球地名外壳</small><b>叠层化石化</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-011" and idx == 0:
        img = resolve("assets/web/plates/archive_desk.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="2060 现实不稳定初期扭曲者普查初稿" loading="lazy">
    <figcaption>现实不稳定初期普查（1995 — 2060）· 2060.11 初编封存</figcaption>
  </figure>
  <div class="archival-note">
    <span class="ui-tag">2060 年现行认知切片</span>
    <div class="an-grid">
      <div><small>初期最强（Class-I）</small><b>EETO-001</b></div>
      <div><small>零星低阶样本</small><b>10 例（多衰减）</b></div>
      <div><small>2056 旁路毛刺</small><b>暂按温漂剔除</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-011" and idx == 1:
        img = resolve("assets/web/plates/windowsill.webp")
        return f"""
<div class="exhibit-stack">
  <figure class="gallery-plate">
    <img src="{img}" alt="跨越三万八千年的两帧同源意志频谱比对" loading="lazy">
    <figcaption>CMP-WILL-2056-40353 · 第一、最强与最后之断代闭环</figcaption>
  </figure>
  <div class="archival-note note-rose">
    <span class="ui-tag">三代原生现实扭曲者峰值谱</span>
    <div class="an-grid">
      <div><small>第一 · 包包（2056）</small><b>109.4 Hm / 1.8 s</b></div>
      <div><small>初期最强 · 艾朵</small><b>自限 118 → 120 Hm</b></div>
      <div><small>最后 · 宁（40353）</small><b>134.8 Hm / 19.4 s</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-012" and idx == 0:
        return """
<div class="archival-note">
  <span class="ui-tag">西垣周四限电夜波段实测 · 2038.11</span>
  <div class="an-grid">
    <div><small>有效窗口</small><b>14 min</b></div>
    <div><small>触发条件</small><b>周四停电夜</b></div>
    <div><small>环境休谟</small><b>95.1 Hm</b></div>
  </div>
</div>"""

    if code == "doc-012" and idx == 1:
        return """
<div class="archival-note">
  <span class="ui-tag">大归乡后相邻载波复测 · 40353.04</span>
  <div class="an-grid">
    <div><small>叠加时延</small><b>+3.2 s</b></div>
    <div><small>叠加音源</small><b>冰港雾笛</b></div>
    <div><small>风险评级</small><b>1 级 Notice</b></div>
  </div>
</div>"""

    return ""


def render_story_widget(code, resolve):
    """Restrained, silent, artistic story touchpoints (ZERO Emoji, ZERO (0/3) counters, ZERO wireframe boxes!)."""
    if code == "window":
        return """
<div class="window-observation" data-open="false">
  <button type="button" class="enter-link iw-latch-btn" data-latch aria-pressed="false">推开这扇窗</button>
</div>"""

    if code == "play":
        return """
<div class="margin-folio bar-lanterns" data-lanterns="waiting">
  <span class="ui-tag">2030 · 周四停服告警</span>
  <p class="lantern-note">22:12，渠道发来告警。传真另列了夜校学员申请改期的 ROOM-XM-0409。</p>
  <button type="button" class="quiet-ref lantern-toggle" aria-pressed="false">查另一间房 · 倒班工人</button>
</div>"""

    if code == "morning":
        return """
<div class="margin-folio">
  <span class="ui-tag">河皋会客室日志</span>
  <ul class="folio-log">
    <li><button type="button" data-log-entry="申请人取消了房间"><em>16:08:11</em> 首张预约单</button></li>
    <li class="log-hi"><button type="button" data-log-entry="同名用户重新预订"><em>16:08:14</em> 第二张预约单</button></li>
    <li><button type="button" data-log-entry="撤权生效"><em>16:09:04</em> 授权记录</button></li>
    <li><button type="button" data-log-entry="撤权后两秒"><em>16:09:06</em> 私信存根</button></li>
  </ul>
</div>"""

    if code == "fiftythird":
        return """
<div class="margin-folio">
  <span class="ui-tag">2075 — 2077</span>
  <strong class="folio-big">52 / 53</strong>
  <p>五十二个星期四走完以后，一月头一个周四。</p>
</div>"""

    if code == "staff":
        return """
<div class="margin-folio">
  <span class="ui-tag">送检账目</span>
  <ul class="folio-log">
    <li><em>一</em> 免费</li>
    <li><em>二</em> 免费</li>
    <li class="log-hi"><em>三</em> 补收前两笔</li>
  </ul>
</div>"""

    if code == "clip":
        return """
<div class="margin-folio">
  <span class="ui-tag">靛青色样</span>
  <div class="indigo-silk" aria-hidden="true"></div>
  <p>2025 寄往澜浦。2076 连同布角在河皋寄存。</p>
</div>"""

    if code == "pocket":
        rabbit = resolve("assets/web/crops/rabbit_only.webp")
        return f"""
<div class="margin-folio">
  <div class="ex-paper mini-paper"><img src="{rabbit}" data-art-kind="cutout" data-cutout-name="rabbit_only" alt="沉睡的白兔" loading="lazy"></div>
  <span class="ui-tag">2087.10 · 第七万格</span>
  <p>窗沿向下挪低了两指。</p>
</div>"""

    if code == "nextstop":
        return """
<div class="margin-folio">
  <span class="ui-tag">沧连港务 · 2112</span>
  <p>双体测量船“下一站号”。买受人签字见船契末页。</p>
</div>"""

    if code == "letters":
        return """
<div class="letters-ribbon-box">
  <button type="button" class="ribbon-btn" data-untie-letters aria-pressed="false" data-label-a="解开丝带 · 展开全部邮戳" data-label-b="收拢丝带 · 折好信摞">
    <span class="ribbon-dot" aria-hidden="true"></span>
    <span class="ribbon-lbl">解开丝带 · 展开全部邮戳</span>
  </button>
  <nav class="ribbon-jumps" aria-label="信笺年代速跳">
    <a href="#letter-fold-1" data-letter-jump="letter-fold-1">第 1 封</a>
    <a href="#letter-fold-32" data-letter-jump="letter-fold-32">第 32 封</a>
    <a href="#letter-fold-88" data-letter-jump="letter-fold-88">第 88 封</a>
    <a href="#letter-fold-125" data-letter-jump="letter-fold-125">第 125 封</a>
    <a href="#letter-fold-160" data-letter-jump="letter-fold-160">第 160 封</a>
    <a href="#letter-200" data-letter-jump="letter-200">第 200 封</a>
  </nav>
</div>"""

    if code == "rentnight":
        return """
<div class="artifact-panel artifact-meter-slip" aria-label="榕洲 301 室预付费电表硬币凑单条">
  <span class="ui-tag">2035.12 · 榕洲 301 室预付费电表</span>
  <svg viewBox="0 0 280 56" fill="none" role="img" aria-label="沙发缝 7.20 元与旧外套 4.30 元凑成 11.50 元电费小票">
    <line x1="6" y1="22" x2="274" y2="22" stroke="var(--t-accent)" stroke-opacity=".34" stroke-dasharray="3 3"/>
    <text x="8" y="15" fill="var(--t-accent)" font-size="9" font-family="monospace">沙发缝 · 7.20 CNY</text>
    <text x="150" y="15" fill="var(--t-accent-2)" font-size="9" font-family="monospace">靛青外套 · 4.30 CNY</text>
    <rect x="8" y="30" width="166" height="8" rx="1" fill="var(--t-accent)" fill-opacity=".68"/>
    <rect x="176" y="30" width="96" height="8" rx="1" fill="var(--t-accent-2)" fill-opacity=".72"/>
    <text x="8" y="51" fill="var(--t-ink-soft)" font-size="8.5" font-family="monospace">合计 11.50 元 · 可购夜间谷电 ~19.2 kWh</text>
  </svg>
  <p class="meter-foot">误充卡号：隔壁 302（次日敲门换回）</p>
</div>"""

    if code == "bai-notes":
        return """
<div class="artifact-panel artifact-keyhook" aria-label="北榆戏服铺柜台第三个铜钩示意">
  <span class="ui-tag">北榆戏服铺 · 柜台 #03 铜钩</span>
  <svg viewBox="0 0 220 82" fill="none" role="img" aria-label="三枚黄铜钥匙钩，第三枚挂着夜航后门备用钥匙">
    <line x1="16" y1="16" x2="204" y2="16" stroke="#7e5226" stroke-width="2" stroke-opacity=".55"/>
    <circle cx="52" cy="16" r="4" fill="#7e5226" fill-opacity=".45"/>
    <path d="M52 20 V38 Q52 46 60 44" stroke="#7e5226" stroke-width="1.6" stroke-opacity=".5"/>
    <circle cx="110" cy="16" r="4" fill="#7e5226" fill-opacity=".45"/>
    <path d="M110 20 V38 Q110 46 118 44" stroke="#7e5226" stroke-width="1.6" stroke-opacity=".5"/>
    <circle cx="168" cy="16" r="4.5" fill="#9a5c22"/>
    <path d="M168 20 V38 Q168 46 176 44" stroke="#9a5c22" stroke-width="1.8"/>
    <circle cx="168" cy="54" r="6" stroke="#9a5c22" stroke-width="1.6"/>
    <line x1="168" y1="60" x2="168" y2="75" stroke="#9a5c22" stroke-width="1.6"/>
    <line x1="168" y1="69" x2="174" y2="69" stroke="#9a5c22" stroke-width="1.5"/>
    <line x1="168" y1="73" x2="172" y2="73" stroke="#9a5c22" stroke-width="1.5"/>
    <text x="20" y="72" fill="#6b431e" font-size="8" font-family="monospace">#03 · 留了 32 年</text>
  </svg>
</div>"""

    if code == "july-custom":
        return """
<div class="artifact-panel artifact-joinery" aria-label="14 毫米北窗半寸黄铜限位木作剖面图">
  <span class="ui-tag">北窗半寸 · 14 mm 黄铜限位剖面</span>
  <svg viewBox="0 0 280 96" fill="none" role="img" aria-label="旧木窗框留出十四毫米通风缝并由黄铜限位榫止位">
    <rect x="20" y="18" width="96" height="58" stroke="var(--t-accent)" stroke-opacity=".58" stroke-width="1.4"/>
    <rect x="130" y="18" width="96" height="58" stroke="var(--t-accent)" stroke-opacity=".58" stroke-width="1.4"/>
    <rect x="116" y="42" width="14" height="10" fill="var(--t-accent-2)" fill-opacity=".72"/>
    <line x1="116" y1="10" x2="130" y2="10" stroke="var(--t-accent-2)" stroke-width="1.4"/>
    <line x1="116" y1="6" x2="116" y2="14" stroke="var(--t-accent-2)" stroke-width="1.2"/>
    <line x1="130" y1="6" x2="130" y2="14" stroke="var(--t-accent-2)" stroke-width="1.2"/>
    <text x="108" y="9" fill="var(--t-accent-2)" font-size="8" font-family="monospace">14 mm ≈ 半寸</text>
    <text x="34" y="51" fill="var(--t-ink-soft)" font-size="8" font-family="sans-serif">固定木梃</text>
    <text x="148" y="51" fill="var(--t-ink-soft)" font-size="8" font-family="sans-serif">北窗活扇</text>
    <text x="20" y="90" fill="var(--t-accent)" font-size="7.5" font-family="monospace">外风 → 窗缝不锁死 · 廊置旧木筷一双</text>
  </svg>
  <p class="joinery-note">考据编号：FIELD-ANT-4920-0707 · 归类：Explained</p>
</div>"""

    if code == "spider":
        return """
<div class="margin-folio">
  <span class="ui-tag">2214 — 40161</span>
  <strong class="folio-big">7 航程 · 200 信</strong>
  <p>四万年主动攻关与四千枚无源浮标，把羁绊最深的人从时间长河里拉回来。</p>
</div>"""

    if code == "beacon":
        return """<div class="margin-folio">
  <span class="ui-tag">黑铁锚星 · 33418</span>
  <strong class="folio-big">70,003</strong>
  <p>三万一千年前的一张停服通知，换来七万零三盏自愿轮值的岸灯。</p>
</div>"""

    if code == "wake":
        flowers = resolve("assets/web/crops/flowers_only.webp")
        return f"""
<div class="stone-slab coffin-knock" data-knocks="0" role="button" tabindex="0" aria-label="轻叩北榆第七层城基下的石面">
  <div class="stone-ripples" aria-hidden="true"></div>
  <span class="ui-tag">北榆第七层城基下</span>
  <p class="ck-status">石面微凉，寂静无声。</p>
  <div class="ck-reveal" hidden>
    <div class="ex-paper mini-paper"><img src="{flowers}" data-art-kind="cutout" data-cutout-name="flowers_only" alt="右鬓三朵白瓣红心花" loading="lazy"></div>
    <p>内壁回敲了三下。</p>
  </div>
</div>"""

    if code == "return":
        return """
<div class="margin-folio">
  <span class="ui-tag">沧连第六校订区</span>
  <p>甲栏暂存：海港倒雨中。<br>乙栏暂存：冰港冰窖旁。</p>
</div>"""

    if code == "port":
        return """
<div class="margin-folio">
  <span class="ui-tag">31017.09.06</span>
  <p>海港第三泊位与冰港第三泊位，同刻并列签发。</p>
</div>"""

    if code == "misha":
        return """
<div class="margin-folio">
  <span class="ui-tag">东岸交界海 · 32641</span>
  <strong class="folio-big">08:53</strong>
  <p>外翼左偏半度，本可多出七秒。</p>
</div>"""

    if code == "clock":
        cn = ["一", "二", "三", "四", "五", "六", "七"]
        years = "".join(
            f'<button type="button" class="fp-yr" data-fp="{i}" aria-pressed="{"true" if i == 7 else "false"}">{cn[i - 1]}</button>'
            for i in range(1, 8)
        )
        return f"""
<div class="margin-folio footprint-audit" data-year="7">
  <span class="ui-tag">市立第六泳池</span>
  <p class="fp-readout">第七年：增量 0.0 毫米，全班双脚未曾长大。</p>
  <div class="fp-tabs" role="group" aria-label="七年脚印记录">{years}</div>
</div>"""

    if code == "spelling":
        return """
<div class="margin-folio spelling-switch" data-form="eeto">
  <span class="ui-tag">双向互见 · 独立存证</span>
  <div class="sp-calligraphy" role="group" aria-label="切换拼写词条">
    <button type="button" class="sp-btn" data-sp="eeto" aria-pressed="true"><b>eeto</b><small>87.6%</small></button>
    <span class="sp-sep" aria-hidden="true">/</span>
    <button type="button" class="sp-btn" data-sp="edo" aria-pressed="false"><b>edo</b><small>12.4%</small></button>
  </div>
  <p class="sp-note" aria-live="polite">北榆清脆调，夹在铁丝绳最右边那张信封上的拼写。</p>
</div>"""

    if code == "will":
        return """
<div class="margin-folio">
  <span class="ui-tag">TAP-HG-205604-K04</span>
  <strong class="folio-big">109.4 Hm · 1.8 s</strong>
  <p>椅侧与机柜各有一只探头。那三秒里，哪一只先有动静？</p>
</div>"""

    if code == "last":
        return """
<div class="margin-folio">
  <span class="ui-tag">40353.03.18 · 北榆雨夜</span>
  <strong class="folio-big">134.8 Hm · 19.4 s</strong>
  <p>三万八千年零改写之后，最后的现实扭曲者动用了她唯一一次意志。</p>
</div>"""

    if code == "ashschool":
        steps = [
            ("00:42", "104.2 Hm", "82", "warn", "空降舱着陆，地下旧厨房铁灶开火，运粮走廊稳态运行。"),
            ("01:09", "96.8 Hm", "60", "warn", "仿古钟楼遭穿甲弹拦腰折断，放学铃声谱骤停。"),
            ("03:54", "88.4 Hm", "24", "alert", "距 88.0 Hm 退货悬崖仅余 0.4 Hm，冷等离子炮锁死豆浆锅。"),
            ("04:40", "102.9 Hm", "78", "ok", "面粉尘爆燃破开面罩，滚烫豆浆与敲锅铃声拉回双向认得，两万四千吨麦稳落铁板。"),
        ]
        btns = "".join(
            f'<button type="button" class="bt-step" data-bt-val="{v}" data-bt-pct="{pct}" data-bt-tone="{tone}" data-bt-note="{esc(note)}" aria-pressed="{"true" if i == 2 else "false"}">{t}</button>'
            for i, (t, v, pct, tone, note) in enumerate(steps)
        )
        return f"""
<div class="margin-folio battle-telemetry" data-tone="alert">
  <span class="ui-tag">走廊康德监测 · 退货死线 88.0 Hm</span>
  <strong class="folio-big bt-val">88.4 Hm</strong>
  <div class="bt-bar" aria-hidden="true"><i style="width:24%"></i><span class="bt-mark" style="left:22%" title="88.0 Hm 退货阈值"></span></div>
  <div class="bt-tabs" role="group" aria-label="战时走廊读数">{btns}</div>
  <p class="bt-note" aria-live="polite">距 88.0 Hm 退货悬崖仅余 0.4 Hm，冷等离子炮锁死豆浆锅。</p>
</div>"""

    if code == "noonblade":
        steps = [
            ("聚光压制", "131.2 Hm", "92", "warn", "昼廷《赤乌号》接引十八城晨祷，正午光柱直接气化蓝黑海冰崖。"),
            ("抽吸溶甲", "65.2 Hm", "30", "alert", "三枚 61 Hm 抽吸鱼雷击穿 68 Hm 剥离线，镀金铜甲塌回湿红砖与旧船板。"),
            ("西岸熄炉", "断镜", "12", "ok", "冷铁炉箅卡死核心棱镜焦点，失控金柱劈开五十海里云穹。"),
        ]
        btns = "".join(
            f'<button type="button" class="bt-step" data-bt-val="{v}" data-bt-pct="{pct}" data-bt-tone="{tone}" data-bt-note="{esc(note)}" aria-pressed="{"true" if i == 1 else "false"}">{t}</button>'
            for i, (t, v, pct, tone, note) in enumerate(steps)
        )
        return f"""
<div class="margin-folio battle-telemetry" data-tone="alert">
  <span class="ui-tag">东岸交界海 · 战区休谟阶差</span>
  <strong class="folio-big bt-val">65.2 Hm</strong>
  <div class="bt-bar" aria-hidden="true"><i style="width:30%"></i><span class="bt-mark" style="left:34%" title="68.0 Hm 因果剥离线"></span></div>
  <div class="bt-tabs" role="group" aria-label="海战阶段读数">{btns}</div>
  <p class="bt-note" aria-live="polite">三枚 61 Hm 抽吸鱼雷击穿 68 Hm 剥离线，镀金铜甲塌回湿红砖与旧船板。</p>
</div>"""

    if code == "redbuoy":
        steps = [
            ("T+00.0 s", "59.4 Hm", "22", "alert", "违规抽吸炮锁船；宁盖妥格里高利母钟，自稳壁 110.2 Hm，主动改写 Δ0.000。"),
            ("T+09.1 s", "37.4°", "54", "ok", "470 nm 非电离力场斜角借力折射热熔弹，击毁外骨骼并诱发护身锚破损。"),
            ("T+18.5 s", "110.2 Hm", "76", "ok", "无护甲踏入 59.4 Hm 真空溶解带，零重力切断四名跳帮手推进气瓶阀。"),
            ("T+64.0 s", "0.004 s", "94", "warn", "借天然暗礁波脊布设三阶折射，诱发《断喙号》电容环自我反噬，母钟漂移 0.0000 s。"),
        ]
        btns = "".join(
            f'<button type="button" class="bt-step" data-bt-val="{v}" data-bt-pct="{pct}" data-bt-tone="{tone}" data-bt-note="{esc(note)}" aria-pressed="{"true" if i == 0 else "false"}">{t}</button>'
            for i, (t, v, pct, tone, note) in enumerate(steps)
        )
        return f"""
<div class="margin-folio battle-telemetry" data-tone="alert">
  <span class="ui-tag">ΔHm_active = 0.000 · 七十一秒记录</span>
  <strong class="folio-big bt-val">59.4 Hm</strong>
  <div class="bt-bar" aria-hidden="true"><i style="width:22%"></i></div>
  <div class="bt-tabs" role="group" aria-label="七十一秒战术节点">{btns}</div>
  <p class="bt-note" aria-live="polite">违规抽吸炮锁船；宁盖妥格里高利母钟，自稳壁 110.2 Hm，主动改写 Δ0.000。</p>
</div>"""

    if code == "seamwar":
        steps = [
            ("+1.00g 海港", "134.1 Hm", "94", "warn", "云上《耀日号》压下三道校订光柱与唯一母本死结网，企图削平重叠海岸。"),
            ("0.00g 白缝", "131.8 Hm", "86", "ok", "艾朵执月牙杖立于十公里白缝案板，折光外海清账、疏缝借重，反挑主死结为单抽活扣。"),
            ("-1.00g 冰港", "68.4 Hm", "32", "alert", "守夜人寒铁编队倒海升空阻击；宁以 Δ0.0 零改写全知报出 2.4° 死角并兜住居民门牌。"),
        ]
        btns = "".join(
            f'<button type="button" class="bt-step" data-bt-val="{v}" data-bt-pct="{pct}" data-bt-tone="{tone}" data-bt-note="{esc(note)}" aria-pressed="{"true" if i == 1 else "false"}">{t}</button>'
            for i, (t, v, pct, tone, note) in enumerate(steps)
        )
        return f"""
<div class="margin-folio battle-telemetry bt-seam" data-tone="ok">
  <span class="ui-tag">十公里双重力战区 · 40353.03.29</span>
  <strong class="folio-big bt-val">131.8 Hm</strong>
  <div class="bt-bar" aria-hidden="true"><i style="width:86%"></i><span class="bt-mark" style="left:50%" title="0.00g 白缝案板"></span></div>
  <div class="bt-tabs" role="group" aria-label="三层战区切换">{btns}</div>
  <p class="bt-note" aria-live="polite">艾朵执月牙杖立于十公里白缝案板，折光外海清账、疏缝借重，反挑主死结为单抽活扣。</p>
</div>"""

    if code == "scissor":
        cuts = [
            ("一", "截重", "画布白粉笔拉出十米经纬线，将九十度侧倾屋脊强行钉回下坠重力。"),
            ("二", "断时", "九寸白银大裁剪剪断三秒盗时缝线，令怪兽未来巨口反咬自身钟盘。"),
            ("三", "解扣", "月牙杖钉死发条轴心，一剪挑散四百一十二段失窃街灯，钟楼敲响一点整。"),
        ]
        btns = "".join(
            f'<button type="button" class="sc-cut" data-sc-note="{esc(note)}" aria-pressed="{"true" if i == 0 else "false"}"><em>第{n}剪</em><span>{name}</span></button>'
            for i, (n, name, note) in enumerate(cuts)
        )
        return f"""
<div class="shear-cadence">
  <div class="sc-list" role="group" aria-label="三剪节拍">{btns}</div>
  <p class="sc-note" aria-live="polite">画布白粉笔拉出十米经纬线，将九十度侧倾屋脊强行钉回下坠重力。</p>
</div>"""

    if code == "bell":
        floors = "".join(
            f'<button type="button" class="el-btn" data-floor="{f}" aria-pressed="{"true" if f == 2 else "false"}">{f}F</button>'
            for f in range(5, 0, -1)
        )
        return f"""
<div class="shaft-scale elevator-panel">
  <span class="el-floor">2F</span>
  <div class="el-ticks" role="group" aria-label="楼层刻度">{floors}</div>
  <p class="el-msg">门开着，没有提示音。</p>
</div>"""

    if code == "hotel":
        beam = '<span class="starbeam-cone" aria-hidden="true"></span>'
        doors = "".join(
            f'<button type="button" class="ht-door{" ht-last" if i == 16 else ""}" data-door="{i:02}" aria-pressed="{"true" if i == 16 else "false"}">'
            f'{beam if i == 16 else ""}'
            f'<span>{i:02}</span><i aria-hidden="true"></i></button>'
            for i in range(1, 17)
        )
        return f"""
<div class="slit-ruler hotel-corridor" data-starbeam="true">
  <span class="ui-tag">凌晨三点</span>
  <p class="ht-msg">16 号房门微开，门缝漏出淡银色星光。</p>
  <div class="ht-slits" role="group" aria-label="三楼十六扇门">{doors}</div>
</div>"""

    if code == "airfield":
        return """
<div class="margin-folio">
  <span class="ui-tag">07 号机 · 白耳雀</span>
  <p>单引擎木架双翼机，自绷桐油帆布翼面。环云杯第六航段，碎云崖。</p>
</div>"""

    if code == "curtain":
        seats = [
            ("一", "白发指挥", "乐池席 · 指挥棒折断在雪景小节"),
            ("二", "剧院经理", "二楼包厢台阶 · 刚冲出栏杆"),
            ("三", "侧幕场务", "右侧吊景绳旁 · 假雪尚未落尽"),
            ("四", "验票员", "大厅入口铁闸内侧"),
            ("五", "礼帽男", "二楼最后一排阴影中"),
            ("六", "艾朵", "第一排正中 · 节目单滑落在地"),
        ]
        btns = "".join(
            f'<button type="button" class="st-stand" data-stand="{esc(role)} · {esc(clue)}" aria-pressed="{"true" if i == 0 else "false"}">'
            f'<em>{n}</em><span>{esc(role)}</span></button>'
            for i, (n, role, clue) in enumerate(seats)
        )
        return f"""
<div class="stage-playbill">
  <div class="pb-list" role="group" aria-label="六声部节目单">{btns}</div>
  <p class="pb-note">第一声部：白发指挥 · 乐池席 · 指挥棒折断在雪景小节</p>
</div>"""

    return ""


def render_plate_zoom(full_ref, cap, image_html):
    return (
        f'<button type="button" class="plate-btn lb-trigger" data-full="{esc(full_ref)}" data-caption="{esc(cap)}" aria-label="查看原图">'
        f'{image_html}</button>'
    )


def render_story_plate(code, resolve, extra_cls=""):
    if code not in STORY_PLATES:
        return ""
    rel, cap, pos = STORY_PLATES[code]
    src = resolve(rel)
    is_crop = rel.startswith("assets/web/crops/")
    full_ref = "assets/human.png" if rel.endswith("staff_only.webp") else rel
    cutout_attrs = (
        f' data-art-kind="cutout" data-cutout-name="{esc(rel.rsplit("/", 1)[-1].removesuffix(".webp"))}"'
        if is_crop
        else ""
    )
    cls = f"gallery-plate {'ex-paper plate-object ' if is_crop else ''}{extra_cls}".strip()
    image_html = f'<img src="{src}"{cutout_attrs} alt="{esc(cap)}" style="object-position:{pos}" loading="lazy">'
    return (
        f'<figure class="{cls}">'
        f'{render_plate_zoom(full_ref, cap, image_html)}'
        f'<figcaption>{esc(cap)}</figcaption>'
        f'</figure>'
    )


def render_postcard(text):
    """Read the message from the letter itself, including the words under the ink."""
    heading, body = text.split("# 雾崖邮政", 1)[1].split("正文：", 1)
    _, postmark, address = [esc(line.strip("! ")) for line in heading.splitlines() if line.strip()]
    lines = [line.strip() for line in body.split("^^", 1)[0].splitlines() if line.strip()]
    *deleted, message, name, corner = lines
    assert len(deleted) == 3 and all(s.startswith("~~") and s.endswith("~~") for s in deleted)
    strike = "".join(f"<del>{esc(line.strip('~'))}</del>" for line in deleted)
    visible, hidden = corner.split("：", 1)[1].rstrip("）").split("。", 1)
    return f"""
<div class="artifact-panel artifact-postcard-wrap pc-card-shell" data-flip-card="postcard">
  <button type="button" class="pc-flip-btn" data-flip="postcard" aria-pressed="false"
          data-label-a="翻到背面" data-label-b="翻回正面">
    <span class="pc-face-front bridge-view"><img src="%%IMG_WUYA%%" alt="夜里，雾崖江大桥亮着两排灯" loading="lazy"></span>
    雾崖江大桥 · 夜景　<span data-flip-label>翻到背面</span> ›
  </button>
  <div class="pc-face-back">
    <div class="pc-addr">{postmark}<br>{address}</div>
    {strike}
    <div>{esc(message)}</div>
    <div class="pc-sender">{esc(name)}</div>
    <details class="pc-corner">
      <summary>{esc(visible)}。 <span>挪开拇指</span></summary>
      {esc(hidden)}
    </details>
  </div>
</div>"""


def render_bespoke_artifact(code, idx=0):
    """Unique non-CSS HTML + pure-vector SVG physical artifacts breaking template sameness (zero blur/feTurbulence)."""
    if code == "doc-008":
        import math
        buoys = []
        for i in range(28):
            ang = i * 2.39996 + (0.2 if idx else 0.0)
            rad = 48 + (i % 7) * 16 + (idx * 6 % 10)
            bx = 180 + math.cos(ang) * rad
            by = 180 + math.sin(ang) * rad
            op = 0.42 + (i % 5) * 0.11
            fill = "#f0c980" if i in (2, 11, 21) else "#7cdce8"
            buoys.append(f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="{2.4 if i in (2,11,21) else 1.5}" fill="{fill}" fill-opacity="{op:.2f}"/>')
        label = "40353 · 第 14,000,000 日孤历回传" if idx else "18888 · 无源机械浮标阵 4,108 枚"
        return f"""
<div class="artifact-panel artifact-sonar" aria-label="深空无源共振阵列极坐标图">
  <div class="sonar-dial">
    <svg viewBox="0 0 360 360" fill="none" role="img" aria-label="无源声呐极坐标浮标图与三百米禁入红圈">
      <circle cx="180" cy="180" r="160" stroke="rgba(124,220,232,.14)" stroke-width="1"/>
      <circle cx="180" cy="180" r="120" stroke="rgba(124,220,232,.16)" stroke-width="1"/>
      <circle cx="180" cy="180" r="88" stroke="rgba(226,104,118,.68)" stroke-width="1.2" stroke-dasharray="5 4"/>
      <circle cx="180" cy="180" r="46" stroke="rgba(124,220,232,.22)" stroke-width="1"/>
      <line x1="20" y1="180" x2="340" y2="180" stroke="rgba(124,220,232,.1)" stroke-width="1"/>
      <line x1="180" y1="20" x2="180" y2="340" stroke="rgba(124,220,232,.1)" stroke-width="1"/>
      <path d="M180 180 L292 68 A160 160 0 0 1 336 180 Z" fill="rgba(124,220,232,.07)"/>
      {''.join(buoys)}
      <circle cx="180" cy="180" r="4.5" fill="#f4d68c"/>
      <text x="186" y="34" fill="rgba(124,220,232,.55)" font-size="10" font-family="monospace">000°</text>
      <text x="304" y="176" fill="rgba(124,220,232,.55)" font-size="10" font-family="monospace">090°</text>
      <text x="186" y="334" fill="rgba(124,220,232,.55)" font-size="10" font-family="monospace">180°</text>
      <text x="26" y="176" fill="rgba(124,220,232,.55)" font-size="10" font-family="monospace">270°</text>
      <text x="188" y="98" fill="rgba(240,124,136,.88)" font-size="10" font-family="monospace">R=300m</text>
    </svg>
  </div>
  <div class="sonar-side">
    <span class="ui-tag">{label}</span>
    <div class="sonar-pulse">
      <svg viewBox="0 0 320 48" fill="none" aria-label="0.65 秒三连低频机械脉冲波形">
        <line x1="0" y1="30" x2="320" y2="30" stroke="rgba(124,220,232,.2)" stroke-width="1"/>
        <path d="M0 30 L34 30 L42 8 L48 40 L56 30 L118 30 L126 11 L132 39 L140 30 L202 30 L210 7 L216 42 L224 30 L320 30" stroke="#7cdce8" stroke-width="1.6"/>
        <text x="42" y="47" fill="rgba(240,201,128,.72)" font-size="9" font-family="monospace">T+0.00s</text>
        <text x="122" y="47" fill="rgba(240,201,128,.72)" font-size="9" font-family="monospace">+0.65s</text>
        <text x="206" y="47" fill="rgba(240,201,128,.72)" font-size="9" font-family="monospace">+1.30s</text>
      </svg>
    </div>
    <div class="sonar-kpis">
      <div><small>浮标总数</small><b>4,108 枚</b></div>
      <div><small>禁入红线</small><b>300 m</b></div>
      <div><small>脉冲间隔</small><b>0.65 s</b></div>
      <div><small>尾迹读数</small><b>106.2 Hm</b></div>
    </div>
  </div>
</div>"""

    if code == "doc-001":
        if idx == 0:
            # Fixed descending decay curve: 0h top-left 108 Hm (y=16) -> 3.3h 95.0 Hm (y=64) -> flat across 336h!
            path_d = "M24 16 C42 18, 52 58, 76 64 L352 64"
            stroke = "#7a4f32"
            txt_c = "#4a3e33"
            cap = "2089 封存后 336h 康德衰减曲线（108 → 3.3h 平齐 95.0 Hm → 恒定）"
            dots = f'<circle cx="24" cy="16" r="3" fill="{stroke}"/><circle cx="76" cy="64" r="3" fill="{stroke}"/><circle cx="352" cy="64" r="3" fill="{stroke}"/>'
            labels = (
                f'<text x="18" y="88" fill="{txt_c}" font-size="8.5" font-family="monospace">0h (108)</text>'
                f'<text x="64" y="88" fill="{txt_c}" font-size="8.5" font-family="monospace">3.3h</text>'
                f'<text x="186" y="88" fill="{txt_c}" font-size="8.5" font-family="monospace">216h</text>'
                f'<text x="326" y="88" fill="{txt_c}" font-size="8.5" font-family="monospace">336h (95.0)</text>'
            )
            floorplan = """
<div class="artifact-panel artifact-floorplan">
  <span class="casechart-cap">EETO-001-A · 夜航二楼阁楼测绘简图</span>
  <svg viewBox="0 0 260 112" fill="none" aria-label="夜航改衣铺二楼阁楼平面简图">
    <rect x="14" y="14" width="232" height="84" stroke="#6f4e37" stroke-opacity=".5" stroke-width="1.2"/>
    <line x1="14" y1="36" x2="72" y2="36" stroke="#6f4e37" stroke-dasharray="3 3" stroke-opacity=".45"/>
    <rect x="86" y="10" width="88" height="8" fill="#7a4f32" fill-opacity=".28" stroke="#7a4f32"/>
    <text x="98" y="30" fill="#4a3e33" font-size="8" font-family="sans-serif">窗台（未锁）</text>
    <rect x="180" y="54" width="54" height="32" stroke="#6f4e37" stroke-opacity=".55"/>
    <text x="187" y="73" fill="#4a3e33" font-size="7.5" font-family="sans-serif">缝纫台</text>
    <rect x="26" y="62" width="44" height="24" stroke="#963830" stroke-dasharray="2 2"/>
    <text x="31" y="77" fill="#963830" font-size="7" font-family="monospace">暗格</text>
  </svg>
</div>"""
            return f"""
<div class="artifact-dual-pair">
  <div class="artifact-panel artifact-casechart">
    <span class="casechart-cap">{cap}</span>
    <svg viewBox="0 0 380 96" fill="none" aria-label="休谟衰减曲线：从 108 Hm 陡降至 95.0 Hm 后保持平直">
      <line x1="20" y1="64" x2="360" y2="64" stroke="{txt_c}" stroke-opacity=".28" stroke-dasharray="3 4" stroke-width="1"/>
      <text x="292" y="58" fill="{txt_c}" fill-opacity=".55" font-size="8" font-family="monospace">95.0 Hm</text>
      <path d="{path_d}" stroke="{stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      {dots}
      {labels}
    </svg>
  </div>
  {floorplan}
</div>"""
        elif idx == 1:
            return """
<div class="artifact-panel artifact-casechart">
  <span class="casechart-cap">40353 重构态恒定带：120 ± 3 Hm</span>
  <svg viewBox="0 0 380 96" fill="none" aria-label="重构态恒定曲线">
    <line x1="20" y1="64" x2="360" y2="64" stroke="#cad2e2" stroke-opacity=".22" stroke-dasharray="3 4" stroke-width="1"/>
    <path d="M24 58 L140 58 L220 28 L352 28" stroke="#f0b5d8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="220" cy="28" r="3" fill="#f0b5d8"/><circle cx="352" cy="28" r="3.5" fill="#f0b5d8"/>
    <text x="18" y="88" fill="#cad2e2" font-size="8.5" font-family="monospace">2003</text>
    <text x="128" y="88" fill="#cad2e2" font-size="8.5" font-family="monospace">2089</text>
    <text x="210" y="88" fill="#cad2e2" font-size="8.5" font-family="monospace">40353</text>
  </svg>
</div>"""
        else:
            return """
<div class="artifact-panel artifact-casechart">
  <span class="casechart-cap">2089.12.15 — 12.28 双探头对照曲线（表层 KC-BY-SURF 虚线 95.0 Hm vs 内壁 KC-BY-SUB02 实线 108.0 Hm）</span>
  <svg viewBox="0 0 380 98" fill="none" aria-label="双探头休谟对照：表层探头 95.0 Hm 与内壁副探头恒定 108.0 Hm 及 23:39:12 轻叩脉冲">
    <line x1="20" y1="64" x2="360" y2="64" stroke="#8ec8d8" stroke-opacity=".55" stroke-dasharray="4 4" stroke-width="1.3"/>
    <path d="M24 28 L294 28 L298 14 L302 31 L306 28 L356 28" stroke="#e09a72" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="298" cy="14" r="3" fill="#f2c97a"/>
    <text x="28" y="21" class="probe-sub-lbl" fill="#e09a72" font-size="7.8" font-family="monospace">KC-BY-SUB02 · 108.0 Hm</text>
    <text x="28" y="58" class="probe-surf-lbl" fill="#8ec8d8" font-size="7.8" font-family="monospace">KC-BY-SURF · 95.0 Hm</text>
    <text x="238" y="11" class="probe-pulse-lbl" fill="#f2c97a" font-size="7.5" font-family="monospace">23:39:12 · 28 dB</text>
    <text x="18" y="88" class="probe-axis-lbl" fill="#b8b2a6" font-size="8" font-family="monospace">12.15</text>
    <text x="148" y="88" class="probe-axis-lbl" fill="#b8b2a6" font-size="8" font-family="monospace">12.21</text>
    <text x="282" y="88" class="probe-pulse-lbl" fill="#f2c97a" font-size="8" font-family="monospace">12.28 23:39</text>
  </svg>
</div>"""

    if code == "doc-002":
        cells = []
        for i in range(1, 110):
            if i == 109:
                cells.append('<button type="button" class="dm-cell dm-outlier" data-clue="f1" data-evidence="ev_109_outlier" title="#109 · 未优化的保留项（点击查看底注）"></button>')
            elif i <= 104:
                cells.append('<i class="dm-cell dm-pass" title="对照组 · 通过盲测并复述永生"></i>')
            else:
                cells.append('<i class="dm-cell dm-base" title="对照组 · 复述永生（未过盲测）"></i>')
        return f"""
<div class="artifact-panel artifact-diffmatrix" aria-label="1 次原案与 108 次平行对照组矩阵">
  <div class="dm-head">
    <span class="ui-tag">1 + 108 = 109 次运行状态矩阵</span>
    <span class="dm-legend"><b>104</b> 盲测通过 · <b>4</b> 未通过 · <em class="dm-key">1</em> 未被优化掉的孤例</span>
  </div>
  <div class="dm-grid" role="group" aria-label="109 格对照矩阵">{''.join(cells)}</div>
  <p class="dm-outlier-note">审计附注：<span class="unreliable-mut" data-orig="第 109 次运行已按常规流程封存归档，未见人工干预痕迹。" data-mut="第 109 次运行检出未署名保留锁（09:00:03.2 跳过主干清洗队列，按原样封板）。">第 109 次运行已按常规流程封存归档，未见人工干预痕迹。</span> <a class="pencil-thread-link" href="#lexicon" data-clue="f2">· 低权重词项拦截残迹见于：STC-DH-19842 →</a></p>
</div>"""

    if code == "doc-004":
        if idx == 4:
            return """
<div class="artifact-panel artifact-seamhorizon" aria-hidden="true">
  <div class="sh-upper"><span>+1.00g</span><span>海港第三泊位 · 降雨倾盆</span><span>XK-31017 // UPPER</span></div>
  <div class="sh-cut"><span>0.00g 白缝剪切面</span></div>
  <div class="sh-lower"><span>-1.00g</span><span>冰港第三泊位 · 白雪不落</span><span>INVERTED // LOWER</span></div>
  <svg class="sh-vectors" viewBox="0 0 640 52" fill="none" aria-hidden="true">
    <path d="M120 4 V20 M116 15 L120 20 L124 15 M320 4 V20 M316 15 L320 20 L324 15 M520 4 V20 M516 15 L520 20 L524 15" stroke="#f29aa4" stroke-width="1.2"/>
    <line x1="20" y1="26" x2="620" y2="26" stroke="rgba(255,255,255,.45)" stroke-dasharray="6 6" stroke-width="1"/>
    <path d="M120 48 V32 M116 37 L120 32 L124 37 M320 48 V32 M316 37 L320 32 L324 37 M520 48 V32 M516 37 L520 32 L524 37" stroke="#8ecaf8" stroke-width="1.2"/>
    <text x="132" y="16" fill="rgba(242,154,164,.75)" font-size="8.5" font-family="monospace">水压 ↓ +1.00g</text>
    <text x="334" y="42" fill="rgba(142,202,248,.75)" font-size="8.5" font-family="monospace">倒悬锚索 ↑ -1.00g</text>
  </svg>
</div>"""
        slice_telemetry = {
            0: ("00", "31017.09.04 14:00", "95.0 Hm", "+1.00g", "浮子 +0.02 m · 常规", 8),
            1: ("01", "31017.09.05 22:18", "94.2 Hm", "+1.00g", "重号队列 #AUT-0001", 22),
            2: ("02", "31017.09.06 00:12", "88.4 Hm", "±0.004g", "水下 -11.8 ℃ · 失锁", 44),
            3: ("03", "31017.09.06 04:40", "72.6 Hm", "-1.00g", "重锤反坠 · 人工接泊", 68),
            5: ("05", "31018.01.19 暂行", "60–135 Hm", "±1.00g", "双岸通航时窗生效", 86),
            6: ("06", "40353.03 总编", "60–135 Hm", "双轨稳态", "高魔三公理定稿", 100),
            7: ("07", "31017.09.06 00:59:53", "72–112 Hm", "缓存冻结", "拉闸前 0.8 s · 未挂载", 56),
        }
        s_no, s_ts, s_hm, s_g, s_note, s_pct = slice_telemetry.get(idx, (f"{idx:02d}", "", "—", "—", "", 50))
        return f"""
<div class="doc004-slice-bar slice-{s_no}" aria-label="深井静态切片遥测条">
  <span class="dsb-no">SLICE {s_no}</span>
  <span class="dsb-ts">{esc(s_ts)}</span>
  <span class="dsb-hm">{esc(s_hm)}</span>
  <span class="dsb-g">{esc(s_g)}</span>
  <span class="dsb-note">{esc(s_note)}</span>
  <span class="dsb-meter" aria-hidden="true"><i style="width:{s_pct}%"></i></span>
</div>"""

    if code == "doc-012":
        init_freq = 1081.0 if idx else 1078.0
        init_x = 22.0 + (init_freq - 1076.0) / 7.0 * 296.0
        init_dx = init_x - 22.0
        second_mark = (
            '<line x1="233.4" y1="16" x2="233.4" y2="48" stroke="#76d8ee" stroke-opacity=".58" stroke-width="1" stroke-dasharray="2 2"/>'
            '<text x="220" y="11" fill="#76d8ee" font-size="8" font-family="monospace">1081.0</text>'
        )
        ticks = []
        for k in range(36):
            f_val = 1076.0 + k * 0.2
            x = 22.0 + k * (296.0 / 35.0)
            is_major = (k % 5 == 0)
            h = 15 if is_major else (9 if k % 5 in (2,) else 5)
            col = "rgba(232,184,114,.58)" if is_major else "rgba(232,184,114,.28)"
            ticks.append(f'<line x1="{x:.1f}" y1="42" x2="{x:.1f}" y2="{42 - h}" stroke="{col}" stroke-width="1"/>')
        pencil_x = 22.0 + (1081.4 - 1076.0) / 7.0 * 296.0
        init_msg = (
            "1081.0 kHz · 远海低频雾笛回声，载波平稳。"
            if idx
            else "1078.0 kHz · 周四限电夜本底沙沙声，隐约传来铁锅与豆浆桶碰撞。"
        )
        return f"""
<div class="artifact-panel artifact-radio" data-freq="{init_freq:.1f}">
  <div class="radio-top">
    <div class="radio-bands" role="group" aria-label="已登记参考频点">
      <button type="button" class="band-chip{' is-active' if idx == 0 else ''}" data-band="1078.0">1078.0 kHz · 早点声</button>
      <button type="button" class="band-chip{' is-active' if idx == 1 else ''}" data-band="1081.0"{' hidden' if idx == 0 else ''}>1081.0 kHz · 冰港雾笛</button>
    </div>
    <div class="radio-eye-cluster" aria-hidden="true">
      <span class="magic-eye-tube" title="翠绿猫眼调谐指示管"></span>
      <output class="radio-freq-out">{init_freq:.1f} kHz</output>
    </div>
  </div>
  <svg viewBox="0 0 340 66" fill="none" role="img" aria-label="短波连续微调刻度盘 1076 至 1083 千赫">
    <path d="M22 42 L88 42 Q106.6 18 122 42 L214 42 Q233.4 20 248 42 L318 42" stroke="rgba(118,216,238,.22)" stroke-width="1.1"/>
    <line x1="22" y1="42" x2="318" y2="42" stroke="rgba(232,184,114,.34)" stroke-width="1"/>
    {''.join(ticks)}
    {second_mark}
    <line x1="{pencil_x:.1f}" y1="44" x2="{pencil_x:.1f}" y2="51" stroke="rgba(235,231,222,.28)" stroke-width="0.9"/>
    <text x="{pencil_x - 7:.1f}" y="58" fill="rgba(235,231,222,.24)" font-size="6.8" font-family="monospace">+0.4</text>
    <g class="radio-needle" data-needle style="transform:translateX({init_dx:.1f}px)">
      <line x1="22" y1="13" x2="22" y2="52" stroke="#e47462" stroke-width="2"/>
      <polygon points="18.5,13 25.5,13 22,19" fill="#e47462"/>
    </g>
    <text x="16" y="62" fill="rgba(235,231,222,.46)" font-size="8" font-family="monospace">1076</text>
    <text x="95" y="11" fill="rgba(232,184,114,.68)" font-size="8" font-family="monospace">1078.0</text>
    <text x="298" y="62" fill="rgba(235,231,222,.46)" font-size="8" font-family="monospace">1083 kHz</text>
  </svg>
  <div class="radio-vernier-wrap">
    <span>微调</span>
    <input type="range" class="radio-vernier radio-slider" min="1076.0" max="1083.0" step="0.1" value="{init_freq:.1f}" aria-label="短波连续微调旋钮">
    <span>滚轮 ±0.1</span>
  </div>
  <p class="radio-whisper" data-radio-whisper aria-live="polite">{init_msg}</p>
  <div class="radio-reels" aria-hidden="true">
    <span>○ 14 min 磁带</span>
    <span>{'○ 40353.04 双载波' if idx else '○ 周四限电夜'}</span>
  </div>
  <div class="radio-climax-panel" hidden></div>
</div>"""

    if code == "chalk":
        return """
<div class="artifact-panel artifact-rulerstrip" aria-hidden="true">
  <svg viewBox="0 0 320 26" fill="none">
    <line x1="0" y1="20" x2="320" y2="20" stroke="#8a6c44" stroke-width="1" stroke-opacity=".5"/>
    <path d="M20 20V8 M40 20V14 M60 20V8 M80 20V14 M100 20V8 M120 20V14 M140 20V8 M160 20V14 M180 20V8 M200 20V14 M220 20V8 M240 20V14 M260 20V8 M280 20V14 M300 20V8" stroke="#8a6c44" stroke-opacity=".6"/>
    <text x="16" y="6" fill="#a83228" font-size="7.5" font-family="monospace">94.0 cm · 未长一分</text>
    <text x="236" y="6" fill="#6b563a" font-size="7.5" font-family="monospace">2019.09</text>
  </svg>
</div>"""

    if code == "lexicon":
        return """
<div class="artifact-panel artifact-formchecks" role="group" aria-label="词项核减复核清单">
  <button type="button" class="lex-check" data-check="lex-1"><span class="lc-box" aria-hidden="true"></span><span>核验主干路由频次 &lt; 0.0002（锅巴）</span><em class="lc-residue">“外婆：锅巴在灶上，火关小一点。”</em></button>
  <button type="button" class="lex-check" data-check="lex-2"><span class="lc-box" aria-hidden="true"></span><span>三年复议期满 · 维持驳回（凉面）</span><em class="lc-residue">“凉面放坨了，下次别挂电话这么快。”</em></button>
  <button type="button" class="lex-check" data-check="lex-3"><span class="lc-box" aria-hidden="true"></span><span>归入低权重销毁回执 #19842（裤脚）</span><em class="lc-residue">“裤脚没短，那就先别拆那条红线。”</em></button>
  <a class="pencil-thread-link lex-next-thread" href="#doc-012" data-clue="f3">· 未抹除周四磁带尾音见于：EETO-012（1081 + 0.4） →</a>
</div>"""

    if code in ("hearing", "empty"):
        return """
<div class="artifact-panel artifact-wavebar" aria-hidden="true">
  <svg viewBox="0 0 380 28" fill="none">
    <path d="M0 14 H22 L28 6 L34 22 L40 14 H76 L82 4 L88 24 L94 10 L100 18 L106 14 H168 L174 8 L180 20 L186 14 H240 L246 5 L252 23 L258 9 L264 19 L270 14 H380" stroke="currentColor" stroke-opacity=".42" stroke-width="1.1"/>
  </svg>
</div>"""

    if code in ("pocket", "hem"):
        return """
<div class="artifact-panel artifact-swatchstub" aria-hidden="true">
  <span class="sw-chip"></span>
  <span class="sw-meta">靛青斜纹布样 · 双线活扣存根</span>
</div>"""

    if code == "chart":
        return """
<div class="artifact-panel artifact-contours" aria-hidden="true">
  <svg viewBox="0 0 220 140" fill="none">
    <path d="M10 120 Q72 80 128 96 T210 38" stroke="rgba(141,188,212,.22)" stroke-width="1"/>
    <path d="M10 92 Q80 54 142 68 T210 14" stroke="rgba(141,188,212,.16)" stroke-width="1" stroke-dasharray="4 3"/>
    <circle cx="172" cy="96" r="22" stroke="rgba(141,188,212,.32)" stroke-width="0.9"/>
    <path d="M172 68 V124 M144 96 H200" stroke="rgba(141,188,212,.28)" stroke-width="0.9"/>
    <text x="169" y="64" fill="rgba(228,201,154,.72)" font-size="8" font-family="monospace">N</text>
    <text x="14" y="134" fill="rgba(141,188,212,.52)" font-size="8" font-family="monospace">12m / 18m / 26m 浅水湾</text>
  </svg>
</div>"""

    if code == "surveyor":
        bars = [
            ("一号", 102.4, 96.2),
            ("二号", 99.8, 88.7),
            ("三号", 96.4, 83.4),
            ("四号", 95.0, 79.2),
        ]
        items = []
        for i, (nm, b0, b1) in enumerate(bars):
            y = 16 + i * 22
            w0 = (b0 - 70) * 5.2
            w1 = (b1 - 70) * 5.2
            col1 = "#d8645c" if b1 < 89 else "#d8b472"
            items.append(
                f'<text x="0" y="{y+9}" fill="#b8b2a6" font-size="9" font-family="sans-serif">{nm}</text>'
                f'<rect x="34" y="{y}" width="{w0:.1f}" height="5" fill="rgba(228,190,118,.32)"/>'
                f'<rect x="34" y="{y+6}" width="{w1:.1f}" height="5" fill="{col1}"/>'
                f'<text x="{40+max(w0,w1):.1f}" y="{y+10}" fill="#d6d0c4" font-size="8.5" font-family="monospace">{b1} Hm</text>'
            )
        hx = 34 + (89 - 70) * 5.2
        return f"""
<div class="artifact-panel artifact-soilbars">
  <span class="ui-tag">38907 基准（淡） vs 38910.04 实测（浓）</span>
  <svg viewBox="0 0 260 106" fill="none" role="img" aria-label="四个监测地块土壤休谟滑坡条形图">
    <line x1="{hx:.1f}" y1="8" x2="{hx:.1f}" y2="98" stroke="#e06c60" stroke-dasharray="3 3" stroke-width="1"/>
    <text x="{hx-2:.1f}" y="7" fill="#e06c60" font-size="7.5" font-family="monospace">89 Hm 绝收线</text>
    {''.join(items)}
  </svg>
</div>"""

    return ""
