# 多人联机你画我猜 (Sketch & Guess)

一个基于 WebSocket 的实时多人在线你画我猜游戏。

## 技术栈

- **前端**: React 18 + TypeScript + Canvas + Socket.io-client
- **后端**: Node.js + Express + TypeScript + Socket.io + Redis
- **部署**: Docker + docker-compose

## 游戏特性

- 支持 4-8 名玩家同时在线
- 实时 Canvas 画布绘图
- 实时聊天和猜词系统
- 回合制游戏机制
- 积分系统和排名
- 房间管理系统

## 快速启动

### Docker 一键启动

```bash
docker-compose up -d --build
```

然后访问: http://localhost:3000

### 本地开发

#### 启动 Redis

```bash
docker run -p 6379:6379 redis:7-alpine
```

#### 启动后端

```bash
cd server
npm install
npm run dev
```

#### 启动前端

```bash
cd client
npm install
npm start
```

访问: http://localhost:3000

## 游戏玩法

1. 输入昵称创建或加入房间
2. 等待其他玩家加入（4-8人）
3. 游戏开始后，每轮一名玩家作为画手
4. 画手根据系统给出的词语在画布上作画
5. 其他玩家通过聊天框猜测词语
6. 猜中词语的玩家和画手均可获得积分
7. 回合限时结束后进入下一轮
8. 率先达到目标分数或完成所有轮次后结算排名

## 项目结构

```
.
├── client/          # 前端 React 应用
├── server/          # 后端 Node.js 服务
├── docker-compose.yml
└── README.md
```
