CREATE TABLE "LiveChat" ("id" TEXT PRIMARY KEY, "tokenHash" TEXT NOT NULL UNIQUE, "closed" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE "LiveChatMessage" ("id" TEXT PRIMARY KEY, "chatId" TEXT NOT NULL REFERENCES "LiveChat"("id") ON DELETE CASCADE ON UPDATE CASCADE, "staff" BOOLEAN NOT NULL DEFAULT false, "body" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "LiveChat_updatedAt_idx" ON "LiveChat"("updatedAt");
CREATE INDEX "LiveChatMessage_chatId_createdAt_idx" ON "LiveChatMessage"("chatId","createdAt");
