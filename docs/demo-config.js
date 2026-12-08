window.WorkbenchDemoConfig = {
  "title": "科研工作台",
  "displayName": "",
  "profile": "",
  "appVersion": "2.7.0",
  "roles": [
    {
      "id": "research",
      "label": "在研项目",
      "purpose": "一项课题建一条主记录，跟踪本人分工、研究阶段和下一个节点。",
      "extraFields": [
        "项目编号",
        "课题或论文名称",
        "本人角色",
        "项目阶段",
        "成果形式",
        "稿件版本",
        "关联记录编号"
      ],
      "topics": []
    },
    {
      "id": "academic_reports",
      "label": "学术报告",
      "purpose": "安排本人主讲或共同报告的学术活动，跟进摘要、课件和报告当天的安排。",
      "extraFields": [
        "主办单位",
        "报告人",
        "摘要或课件截止日期",
        "关联记录编号"
      ],
      "topics": []
    },
    {
      "id": "conference_organizing",
      "label": "会议筹办",
      "purpose": "跟进本人负责的学术会议，管理嘉宾、议程、分工和会务节点。",
      "extraFields": [
        "主办单位",
        "嘉宾",
        "议程版本",
        "本人分工",
        "会务节点",
        "关联记录编号"
      ],
      "topics": []
    },
    {
      "id": "papers",
      "label": "论文",
      "purpose": "登记已形成且本人确认纳入成果的论文，记清录用或发表情况。",
      "extraFields": [
        "作者",
        "投稿阶段",
        "期刊",
        "稿号",
        "DOI",
        "关联记录编号"
      ],
      "topics": []
    },
    {
      "id": "awards",
      "label": "获奖",
      "purpose": "按奖项、年度和等级登记已确认的获奖成果，并保留署名依据。",
      "extraFields": [
        "获奖年度",
        "获奖等级",
        "获奖人及排名",
        "授奖单位",
        "关联记录编号"
      ],
      "topics": []
    },
    {
      "id": "ip",
      "label": "软著专利",
      "purpose": "登记已经取得的软件著作权和专利，记清权利人与对应编号。",
      "extraFields": [
        "类型",
        "权利人",
        "登记号",
        "专利申请号",
        "授权公告号",
        "权利状态",
        "关联记录编号"
      ],
      "topics": []
    },
    {
      "id": "grants",
      "label": "项目基金",
      "purpose": "登记已立项、已签约或已结项的项目。用同一条项目台账记录资助和结项信息。",
      "extraFields": [
        "资助单位",
        "项目编号",
        "执行期限",
        "本人角色",
        "项目阶段",
        "结项日期",
        "关联记录编号",
        "归档来源记录编号"
      ],
      "topics": []
    },
    {
      "id": "academic_archive",
      "label": "学术活动档案",
      "purpose": "按主讲、筹办或参与查找已经完成的学术活动和实际使用的材料。",
      "extraFields": [
        "主办单位",
        "报告人",
        "本人分工",
        "议程版本",
        "关联记录编号",
        "归档来源记录编号"
      ],
      "topics": [
        {
          "name": "主讲",
          "folder": "01_主讲报告"
        },
        {
          "name": "筹办",
          "folder": "02_筹办会议"
        },
        {
          "name": "参与",
          "folder": "03_参与活动"
        }
      ]
    },
    {
      "id": "shared",
      "label": "资料库",
      "purpose": "在多个身份中查找可重复使用的简介、正式模板、公开成果和案例。",
      "extraFields": [
        "资产类别",
        "适用受众",
        "使用范围",
        "材料版本"
      ],
      "topics": []
    }
  ],
  "home": [
    "overview",
    "today",
    "calendar",
    "journal",
    "dates"
  ],
  "navigation": [
    {
      "id": "home",
      "label": "个人主页",
      "view": "home",
      "children": [
        {
          "id": "shared",
          "label": "资料库",
          "view": "role",
          "role": "shared",
          "defaultKind": "item"
        }
      ]
    },
    {
      "id": "personal",
      "label": "个人事务",
      "view": "personal"
    },
    {
      "id": "research_work",
      "label": "科研管理",
      "view": "group",
      "children": [
        {
          "id": "research",
          "label": "在研项目",
          "view": "role",
          "role": "research",
          "defaultKind": "item"
        },
        {
          "id": "academic_activity",
          "label": "学术活动",
          "view": "group",
          "children": [
            {
              "id": "academic_reports",
              "label": "学术报告",
              "view": "role",
              "role": "academic_reports",
              "defaultKind": "event"
            },
            {
              "id": "conference_organizing",
              "label": "会议筹办",
              "view": "role",
              "role": "conference_organizing",
              "defaultKind": "event"
            },
            {
              "id": "academic_archive",
              "label": "学术活动档案",
              "view": "role",
              "role": "academic_archive",
              "defaultKind": "event"
            }
          ]
        },
        {
          "id": "achievements",
          "label": "成果管理",
          "view": "group",
          "children": [
            {
              "id": "papers",
              "label": "论文",
              "view": "role",
              "role": "papers",
              "defaultKind": "item"
            },
            {
              "id": "awards",
              "label": "获奖",
              "view": "role",
              "role": "awards",
              "defaultKind": "item"
            },
            {
              "id": "ip",
              "label": "软著专利",
              "view": "role",
              "role": "ip",
              "defaultKind": "item"
            },
            {
              "id": "grants",
              "label": "项目基金",
              "view": "role",
              "role": "grants",
              "defaultKind": "item"
            }
          ]
        }
      ]
    }
  ],
  "appearance": {
    "accent": "#4167B1",
    "density": "comfortable",
    "homeHeader": "plain"
  },
  "archiveTargets": {
    "research": "grants",
    "academic_reports": "academic_archive",
    "conference_organizing": "academic_archive"
  }
};
