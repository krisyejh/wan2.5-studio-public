#!/bin/bash

if [ ! -f "/Users/yejianhongali/Downloads/storyboards/input/三生三世十里桃花_第1-5章.txt" ]; then
  echo "Error: /Users/yejianhongali/Downloads/storyboards/input/三生三世十里桃花_第1-5章.txt not found!" >&2
  exit 1
fi


MYSTRINGS_JSON=$(jq -Rs . /Users/yejianhongali/Downloads/storyboards/input/三生三世十里桃花_第1-5章.txt)

APP_ID="c37af886cf7b417491d399e8639120c3"

curl --location "https://dashscope.aliyuncs.com/api/v2/apps/agent/$APP_ID/compatible-mode/v1/responses" \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer ${DASHSCOPE_API_KEY}" \
--data '{
    "input": "你是谁？",
    "biz_params": {
        "file_content": '"$MYSTRINGS_JSON"'
    },
    "background": true
}'


