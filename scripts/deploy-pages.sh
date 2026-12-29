#!/bin/bash
# 构建静态站点并发布到 gh-pages 分支（GitHub Pages 源）。
# 在临时目录里构建，避免影响正在运行的 next dev 的 .next 产物。
set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "${PROJECT_ROOT}"

BASE_PATH="${GITHUB_PAGES_BASE_PATH:-/chemistry-}"
REMOTE_URL="$(git remote get-url origin)"

TMP_DIR="$(mktemp -d)"
cleanup() { rm -rf "${TMP_DIR}"; }
trap cleanup EXIT

echo "==> 复制源码到临时目录构建"
tar -C "${PROJECT_ROOT}" \
  --exclude=./node_modules --exclude=./.next --exclude=./.git --exclude=./out --exclude=./.pages \
  -cf - . | tar -C "${TMP_DIR}" -xf -
ln -s "${PROJECT_ROOT}/node_modules" "${TMP_DIR}/node_modules"

echo "==> 静态导出（basePath=${BASE_PATH}）"
cd "${TMP_DIR}"
GITHUB_PAGES=1 GITHUB_PAGES_BASE_PATH="${BASE_PATH}" pnpm exec next build

echo "==> 推送到 gh-pages 分支"
cd "${PROJECT_ROOT}"
rm -rf .pages
mkdir -p .pages
cp -r "${TMP_DIR}/out/." .pages/

cd .pages
git init -q
git checkout -q -b gh-pages
git add -A
git -c user.name="github-actions[bot]" \
    -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
    commit -q -m "chore: deploy GitHub Pages ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
git push -f "${REMOTE_URL}" gh-pages

cd "${PROJECT_ROOT}"
rm -rf .pages
echo "==> 完成"
