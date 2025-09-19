import { Server } from "socket.io";
import http from "http";
import express from "express";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173"], // frontend URL
    methods: ["GET", "POST"],
  },
});

// ========== QUẢN LÝ USER ONLINE ==========
const userSocketMap = {}; // {userId: socketId}

export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);

  const userId = socket.handshake.query.userId;
  if (userId) {
    userSocketMap[userId] = socket.id;
  }

  // cập nhật danh sách online users cho tất cả client
  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  // ========== CALL / VIDEO CALL SIGNALING ==========

  // Người gọi gửi offer cho người nhận
  socket.on("call-user", ({ offer, to, caller }) => {
    const receiverSocketId = userSocketMap[to];
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("call-made", {
        offer,
        socket: socket.id,
        caller,
      });
    }
  });

  // Người nhận trả lời (answer) lại
  socket.on("make-answer", ({ answer, to }) => {
    const receiverSocketId = userSocketMap[to];
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("answer-made", {
        socket: socket.id,
        answer,
      });
    }
  });

  // Trao đổi ICE candidate để kết nối peer-to-peer
  socket.on("ice-candidate", ({ candidate, to }) => {
    const receiverSocketId = userSocketMap[to];
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("ice-candidate", {
        candidate,
        from: socket.id,
      });
    }
  });

  // Kết thúc cuộc gọi
  socket.on("end-call", ({ to }) => {
    const receiverSocketId = userSocketMap[to];
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("call-ended", { from: socket.id });
    }
  });

  // ========== DISCONNECT ==========
  socket.on("disconnect", () => {
    console.log("A user disconnected:", socket.id);
    delete userSocketMap[userId];
    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});

export { io, app, server };
