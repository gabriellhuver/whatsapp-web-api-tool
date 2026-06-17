#!/usr/bin/env node
require('dotenv').config();

const mongoose = require('mongoose');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const Instance = require('../src/models/Instance');
const InstanceLog = require('../src/models/InstanceLog');
const InstanceEvent = require('../src/models/InstanceEvent');

function printUsage() {
  console.log(`Uso:
  npm run clear-logs -- <instanceId>
  npm run clear-logs -- --all
  npm run clear-logs -- --all --events

Opções:
  --all       Limpa logs de todas as instâncias
  --events    Também limpa a tabela de eventos (além dos logs)
`);
}

async function resolveTargets(args) {
  const all = args.includes('--all');
  const positional = args.filter((arg) => !arg.startsWith('--'));

  if (all) {
    const instances = await Instance.find().select('_id name');
    return instances.map((item) => ({
      id: item._id.toString(),
      name: item.name,
    }));
  }

  if (!positional.length) {
    printUsage();
    process.exit(1);
  }

  const targets = [];
  for (const id of positional) {
    const instance = await Instance.findById(id).select('_id name');
    if (!instance) {
      console.error(`Instância não encontrada: ${id}`);
      process.exit(1);
    }
    targets.push({ id: instance._id.toString(), name: instance.name });
  }

  return targets;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printUsage();
    process.exit(0);
  }

  const includeEvents = args.includes('--events');

  await connectDatabase();

  const targets = await resolveTargets(args);
  let totalLogs = 0;
  let totalEvents = 0;

  for (const target of targets) {
    const logResult = await InstanceLog.deleteMany({
      instanceId: new mongoose.Types.ObjectId(target.id),
    });
    totalLogs += logResult.deletedCount || 0;

    let eventsDeleted = 0;
    if (includeEvents) {
      const eventResult = await InstanceEvent.deleteMany({
        instanceId: new mongoose.Types.ObjectId(target.id),
      });
      eventsDeleted = eventResult.deletedCount || 0;
      totalEvents += eventsDeleted;
    }

    const suffix = includeEvents ? `, ${eventsDeleted} eventos` : '';
    console.log(`✓ ${target.name} (${target.id}): ${logResult.deletedCount || 0} logs${suffix}`);
  }

  console.log(`\nTotal: ${totalLogs} logs removidos${includeEvents ? `, ${totalEvents} eventos` : ''}.`);
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Falha ao limpar logs:', err.message);
  process.exit(1);
});
