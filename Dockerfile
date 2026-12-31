FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev
FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/web/dist ./web/dist
COPY src ./src
COPY scripts/nas/garmin.sh scripts/nas/garmin.mjs ./scripts/nas/
COPY package.json ./
# Fills a synthetic account, see scripts/fill.ts.
COPY scripts/fill.ts scripts/sampleContent.ts scripts/sampleMeals.ts scripts/samplePhoto.ts ./scripts/
COPY web/features/learn/interview.ts ./web/features/learn/
COPY web/features/planner/schedule.ts ./web/features/planner/
COPY web/shared/dates.ts web/shared/repeats.ts web/shared/vegDays.ts ./web/shared/
USER node
CMD ["node","src/server.ts"]
