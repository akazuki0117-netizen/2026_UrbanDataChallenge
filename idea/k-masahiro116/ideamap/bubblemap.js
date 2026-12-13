// ダブルバブル型マインドマップ。画面の「bubblemap.js に保存」がこのファイルを上書きする。
window.BUBBLEMAP_BASE = {
  "version": 1,
  "nextId": 24,
  "root": {
    "id": "root",
    "label": "校則",
    "note": "二つの主題を見比べる。共通点は中央、それぞれにしかないことは外側。",
    "children": [
      {
        "id": "bubble-left",
        "label": "ブラック校則",
        "note": "ブラックと思われる校則",
        "side": "left",
        "children": [
          {
            "id": "n1",
            "label": "頭髪",
            "note": "",
            "children": [
              {
                "id": "n2",
                "label": "地毛証明",
                "note": "地毛だと届け出させる",
                "children": []
              },
              {
                "id": "n3",
                "label": "黒染め",
                "note": "染めた髪を黒く戻させる",
                "children": []
              }
            ]
          },
          {
            "id": "n4",
            "label": "身だしなみ",
            "note": "",
            "children": [
              {
                "id": "n5",
                "label": "下着の色の指定",
                "note": "",
                "children": []
              },
              {
                "id": "n6",
                "label": "性別で制服が選べない",
                "note": "",
                "children": []
              }
            ]
          },
          {
            "id": "n7",
            "label": "指導",
            "note": "",
            "children": [
              {
                "id": "n8",
                "label": "書いていない指導",
                "note": "文書にないのに、現場で強いる",
                "children": []
              },
              {
                "id": "n9",
                "label": "理由が書いていない",
                "note": "なぜその決まりかが校則にない",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "id": "n19",
        "label": "文書に書いてある",
        "note": "どちらも校則として残る",
        "side": "shared",
        "children": []
      },
      {
        "id": "n20",
        "label": "生徒が守る",
        "note": "",
        "side": "shared",
        "children": []
      },
      {
        "id": "n21",
        "label": "破ると指導がありうる",
        "note": "",
        "side": "shared",
        "children": []
      },
      {
        "id": "n22",
        "label": "入学前に知る",
        "note": "学校を選ぶ前の情報になる",
        "side": "shared",
        "children": []
      },
      {
        "id": "n23",
        "label": "千葉県立高校で見比べる",
        "note": "",
        "side": "shared",
        "children": []
      },
      {
        "id": "bubble-right",
        "label": "一般的な校則",
        "note": "ブラック校則に属さない校則",
        "side": "right",
        "children": [
          {
            "id": "n10",
            "label": "頭髪",
            "note": "",
            "children": [
              {
                "id": "n11",
                "label": "清潔な範囲で整える",
                "note": "名前を挙げて禁止しない",
                "children": []
              }
            ]
          },
          {
            "id": "n12",
            "label": "生活",
            "note": "",
            "children": [
              {
                "id": "n13",
                "label": "授業中のスマホ",
                "note": "持っていること自体ではなく、授業中はしまっておく",
                "children": []
              },
              {
                "id": "n14",
                "label": "遅刻・欠席の連絡",
                "note": "",
                "children": []
              }
            ]
          },
          {
            "id": "n15",
            "label": "学校生活",
            "note": "",
            "children": [
              {
                "id": "n16",
                "label": "いじめの禁止",
                "note": "",
                "children": []
              },
              {
                "id": "n17",
                "label": "通学の安全",
                "note": "",
                "children": []
              },
              {
                "id": "n18",
                "label": "清掃・備品",
                "note": "当番と、学校のものを壊さない",
                "children": []
              }
            ]
          }
        ]
      }
    ]
  }
};
