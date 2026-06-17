#!/usr/bin/env node
require('dotenv').config();

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const mongoose = require('mongoose');

const config = require('../config');
const { buildContainer } = require('../config/container');
const { connectDatabase } = require('../config/database');
const { connectRedis, createRedisClient } = require('../config/redis');
const { initializeQueues } = require('../queues');
const logger = require('../utils/logger');

async function main() {
  await connectDatabase();
  await connectRedis();
  initializeQueues();

  const services = buildContainer();
  await services.apiKeyService.assertMcpAccess();

  const server = new McpServer({
    name: 'whatsapp-platform',
    version: '1.0.0',
  });

  server.tool(
    'list_instances',
    'List all WhatsApp instances',
    {
      status: z.string().optional().describe('Filter by status'),
      page: z.number().optional().describe('Page number'),
      limit: z.number().optional().describe('Items per page'),
    },
    async ({ status, page, limit }) => {
      const result = await services.instanceService.listInstances({ status, page, limit });
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    'get_instance',
    'Get instance details by ID',
    { id: z.string().describe('Instance ID') },
    async ({ id }) => {
      const instance = await services.instanceService.getInstanceStatus(id);
      return { content: [{ type: 'text', text: JSON.stringify(instance, null, 2) }] };
    }
  );

  server.tool(
    'get_instance_status',
    'Get live instance status',
    { id: z.string().describe('Instance ID') },
    async ({ id }) => {
      const status = await services.instanceService.getInstanceStatus(id);
      return { content: [{ type: 'text', text: JSON.stringify(status, null, 2) }] };
    }
  );

  server.tool(
    'start_instance',
    'Start a WhatsApp instance',
    { id: z.string().describe('Instance ID') },
    async ({ id }) => {
      const result = await services.instanceService.startInstance(id);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'stop_instance',
    'Stop a WhatsApp instance',
    { id: z.string().describe('Instance ID') },
    async ({ id }) => {
      const result = await services.instanceService.stopInstance(id);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'restart_instance',
    'Restart a WhatsApp instance',
    { id: z.string().describe('Instance ID') },
    async ({ id }) => {
      const result = await services.instanceService.restartInstance(id);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'logout_instance',
    'Logout WhatsApp from instance',
    { id: z.string().describe('Instance ID') },
    async ({ id }) => {
      const result = await services.instanceService.logoutInstance(id);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'get_qrcode',
    'Get QR code for instance authentication',
    { id: z.string().describe('Instance ID') },
    async ({ id }) => {
      const result = await services.instanceService.getQRCode(id);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'get_pairing_code',
    'Get pairing code for phone number authentication',
    {
      id: z.string().describe('Instance ID'),
      phoneNumber: z.string().describe('Phone number with country code'),
    },
    async ({ id, phoneNumber }) => {
      const result = await services.instanceService.getPairingCode(id, phoneNumber);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'send_message',
    'Send a text message via WhatsApp instance',
    {
      instanceId: z.string().describe('Instance ID'),
      to: z.string().describe('Recipient phone or chat ID'),
      message: z.string().describe('Message text'),
    },
    async ({ instanceId, to, message }) => {
      const result = await services.messageService.sendMessage(instanceId, to, message);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'send_media',
    'Send media message via WhatsApp instance',
    {
      instanceId: z.string().describe('Instance ID'),
      to: z.string().describe('Recipient phone or chat ID'),
      filePath: z.string().describe('Absolute path to media file'),
      caption: z.string().optional().describe('Media caption'),
    },
    async ({ instanceId, to, filePath, caption }) => {
      const result = await services.messageService.sendMedia(
        instanceId,
        to,
        { path: filePath },
        { caption }
      );
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    'list_chats',
    'List chats for an instance',
    { instanceId: z.string().describe('Instance ID') },
    async ({ instanceId }) => {
      const chats = await services.chatService.listChats(instanceId);
      return { content: [{ type: 'text', text: JSON.stringify(chats, null, 2) }] };
    }
  );

  server.tool(
    'get_chat',
    'Get chat details',
    {
      instanceId: z.string().describe('Instance ID'),
      chatId: z.string().describe('Chat ID'),
    },
    async ({ instanceId, chatId }) => {
      const chat = await services.chatService.getChat(instanceId, chatId);
      return { content: [{ type: 'text', text: JSON.stringify(chat, null, 2) }] };
    }
  );

  server.tool(
    'list_contacts',
    'List contacts for an instance',
    { instanceId: z.string().describe('Instance ID') },
    async ({ instanceId }) => {
      const contacts = await services.chatService.listContacts(instanceId);
      return { content: [{ type: 'text', text: JSON.stringify(contacts, null, 2) }] };
    }
  );

  server.tool(
    'list_groups',
    'List groups for an instance',
    { instanceId: z.string().describe('Instance ID') },
    async ({ instanceId }) => {
      const groups = await services.chatService.listGroups(instanceId);
      return { content: [{ type: 'text', text: JSON.stringify(groups, null, 2) }] };
    }
  );

  server.tool(
    'get_profile',
    'Get WhatsApp profile information',
    { instanceId: z.string().describe('Instance ID') },
    async ({ instanceId }) => {
      const profile = await services.profileService.getProfile(instanceId);
      return { content: [{ type: 'text', text: JSON.stringify(profile, null, 2) }] };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('MCP Server running on stdio');
}

main().catch((err) => {
  console.error('MCP Server failed:', err);
  process.exit(1);
});
