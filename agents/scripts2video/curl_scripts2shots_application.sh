#!/bin/bash

if [ ! -f "/Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/scripts-穿成凶手我靠验尸洗白part01_第1-5章_剧本.json" ]; then
  echo "Error: /Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/scripts-穿成凶手我靠验尸洗白part01_第1-5章_剧本.json not found!" >&2
  exit 1
fi


BACKGROUNDINFO=$(jq -Rs . /Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/backgroundInfoPics)
CHARACTERINFO=$(jq -Rs . /Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/characterWithPics)
STORYSCRIPTS=$(jq -Rs . /Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/storyScripts)
STORYSUMMARY=$(jq -Rs . /Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/storySummary)

PICTURESTYPE="日式新海诚风,参考《天气之子》色彩,画面通透感80%"

APP_ID="c7caa0218cad489695ff9ea0476be46d"

curl --location "https://dashscope.aliyuncs.com/api/v1/apps/$APP_ID/completion" \
--header 'X-DashScope-SSE: enable' \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer ${DASHSCOPE_API_KEY}" \
--data '{
    "input": {
        "prompt": "go",
        "biz_params": {
            "backgroundInfoPics": '"$BACKGROUNDINFO"',
            "characterWithPics": '"$CHARACTERINFO"',
            "storyScripts": '"$STORYSCRIPTS"',
            "storySummary": '"$STORYSUMMARY"',
            "pictureStyle": "日式新海诚风,参考《天气之子》色彩,画面通透感80%"
    }
    },
    "parameters":  {
        "flow_stream_mode": "message_format"
    },
    "debug": {}
}'


