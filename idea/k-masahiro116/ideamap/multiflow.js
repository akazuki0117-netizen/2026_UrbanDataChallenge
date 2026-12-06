// マルチフローマインドマップ。画面の「multiflow.js に保存」がこのファイルを上書きする。
window.MULTIFLOW_BASE = {
  "version": 1,
  "nextId": 18,
  "root": {
    "id": "root",
    "label": "校則",
    "note": "左から右へ、原因、校則事例、結果の順。校則事例は複数置ける。",
    "children": [
      {
        "id": "n1",
        "label": "地毛証明",
        "note": "地毛だと届け出させる",
        "side": "case",
        "children": [
          {
            "id": "n2",
            "label": "原因",
            "note": "",
            "side": "left",
            "children": [
              {
                "id": "n3",
                "label": "地毛が黒い髪と違う",
                "note": "茶色い髪の生徒に出すよう言う",
                "children": []
              }
            ]
          },
          {
            "id": "n4",
            "label": "結果",
            "note": "",
            "side": "right",
            "children": [
              {
                "id": "n5",
                "label": "写真と署名が要る",
                "note": "",
                "children": []
              },
              {
                "id": "n6",
                "label": "色が変わったら再提出",
                "note": "",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "id": "n7",
        "label": "黒染め",
        "note": "染めた髪を黒く戻す指導",
        "side": "case",
        "children": [
          {
            "id": "n8",
            "label": "原因",
            "note": "",
            "side": "left",
            "children": [
              {
                "id": "n9",
                "label": "元に戻すと書いてある",
                "note": "染めた場合は元に戻す、と文書にある形",
                "children": []
              }
            ]
          },
          {
            "id": "n10",
            "label": "結果",
            "note": "",
            "side": "right",
            "children": [
              {
                "id": "n11",
                "label": "期限を切って染めさせる",
                "note": "",
                "children": []
              },
              {
                "id": "n12",
                "label": "直るまで繰り返し呼ぶ",
                "note": "",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "id": "n13",
        "label": "下着の色",
        "note": "色の指定",
        "side": "case",
        "children": [
          {
            "id": "n14",
            "label": "原因",
            "note": "",
            "side": "left",
            "children": [
              {
                "id": "n15",
                "label": "色の指定が校則にある",
                "note": "",
                "children": []
              }
            ]
          },
          {
            "id": "n16",
            "label": "結果",
            "note": "",
            "side": "right",
            "children": [
              {
                "id": "n17",
                "label": "指定に合わないと指導される",
                "note": "",
                "children": []
              }
            ]
          }
        ]
      }
    ]
  }
};
