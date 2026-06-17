const { asyncHandler, successResponse } = require('../utils/helpers');

class ChatController {
  constructor({ chatService }) {
    this.chatService = chatService;
  }

  listChats = asyncHandler(async (req, res) => {
    const chats = await this.chatService.listChats(req.query.instanceId);
    return successResponse(res, chats);
  });

  getChat = asyncHandler(async (req, res) => {
    const chat = await this.chatService.getChat(req.query.instanceId, req.params.id);
    return successResponse(res, chat);
  });

  listContacts = asyncHandler(async (req, res) => {
    const contacts = await this.chatService.listContacts(req.query.instanceId);
    return successResponse(res, contacts);
  });

  listGroups = asyncHandler(async (req, res) => {
    const groups = await this.chatService.listGroups(req.query.instanceId);
    return successResponse(res, groups);
  });
}

module.exports = ChatController;
