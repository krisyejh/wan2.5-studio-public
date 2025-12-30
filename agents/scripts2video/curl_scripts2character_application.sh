#!/bin/bash

if [ ! -f "/Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/scripts-穿成凶手我靠验尸洗白part01_第1-5章_剧本.json" ]; then
  echo "Error: /Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/scripts-穿成凶手我靠验尸洗白part01_第1-5章_剧本.json not found!" >&2
  exit 1
fi


MYSTRINGS_JSON=$(jq -Rs . /Users/yejianhongali/workDir/wan2.5-studio/agents/scripts2video/scripts-穿成凶手我靠验尸洗白part01_第1-5章_剧本.json)

APP_ID="12063ae0c2dc4b3ba73e6418d387dae7"

curl --location "https://dashscope.aliyuncs.com/api/v1/apps/$APP_ID/completion" \
--header 'X-DashScope-SSE: enable' \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer ${DASHSCOPE_API_KEY}" \
--data '{
    "input": {
        "prompt": "go",
        "biz_params": {
            "storyscripts": '"$MYSTRINGS_JSON"'
    }
    },
    "parameters":  {
        "flow_stream_mode": "message_format"
    },
    "debug": {}
}'


