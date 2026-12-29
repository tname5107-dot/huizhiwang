"""豆包 Vision API — 通过火山引擎 Ark 分析图片"""
import base64
import sys
import os
import json

API_KEY = os.environ.get("ARK_API_KEY", "")
API_BASE = "https://ark.cn-beijing.volces.com/api/v3"
MODEL = os.environ.get("ARK_MODEL", "doubao-seed-2-0-lite-260215")

def analyze_image(image_path: str, prompt: str = "请详细描述这张图片的内容、风格、色彩和构图"):
    import requests

    with open(image_path, "rb") as f:
        image_data = base64.standard_b64encode(f.read()).decode("utf-8")

    ext = os.path.splitext(image_path)[1].lower()
    mime_map = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
    mime_type = mime_map.get(ext, "image/png")

    body = {
        "model": MODEL,
        "input": [{
            "role": "user",
            "content": [
                {"type": "input_image", "image_url": f"data:{mime_type};base64,{image_data}"},
                {"type": "input_text", "text": prompt},
            ]
        }],
    }

    resp = requests.post(
        f"{API_BASE}/responses",
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Content-Type": "application/json",
        },
        json=body,
        timeout=120,
    )

    if resp.status_code != 200:
        print(f"Error {resp.status_code}: {resp.text}")
        sys.exit(1)

    result = resp.json()
    for output in result.get("output", []):
        if output["type"] == "message":
            for c in output.get("content", []):
                if c["type"] == "output_text":
                    return c["text"]

    return json.dumps(result, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python vision.py <image_path> [prompt]")
        sys.exit(1)

    image_path = sys.argv[1]
    prompt = sys.argv[2] if len(sys.argv) > 2 else "请详细描述这张图片的内容、风格、色彩和构图"

    if not API_KEY:
        print("Error: Set ARK_API_KEY environment variable")
        sys.exit(1)

    print(analyze_image(image_path, prompt))
