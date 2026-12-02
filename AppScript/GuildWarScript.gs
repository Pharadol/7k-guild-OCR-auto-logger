function openGuildWarModal() {
  const html = HtmlService.createHtmlOutputFromFile('GuildWar')
    .setWidth(1400)
    .setHeight(800)
    .setTitle('XForces Guild War Logger');
  SpreadsheetApp.getUi().showModalDialog(html, '⚔️ XForces Guild War Logger');
}

function getGuildWarConfig() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = ss.getSheets();
  const seasons = [];
  let members = [];

  const excludedTabs = new Set(['Template', 'Boss Guild', 'Boss Guild Log']);

  sheets.forEach(s => {
    const cleanName = s.getName().trim();
    const isWarTab = /^Season \d+$/i.test(cleanName)
      || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(cleanName)
      || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\s*-\s*\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(cleanName);

    if (!excludedTabs.has(cleanName) && isWarTab) {
      seasons.push(cleanName);
      const lastRow = s.getLastRow();
      if (lastRow >= 4) {
        const colA = s.getRange(4, 1, lastRow - 3, 1).getValues().flat();
        const tabMembers = [];
        for (let i = 0; i < colA.length; i++) {
          const val = String(colA[i] || '').trim();
          if (/^sum$/i.test(val)) break;
          if (val) tabMembers.push(val);
        }
        if (tabMembers.length > 0) members = tabMembers;
      }
    }
  });

  return { seasons, members };
}

function saveGuildWarData(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const targetSeason = String(payload.season).trim();
  const sheet = ss.getSheetByName(targetSeason)
    || ss.getSheets().find(s => s.getName().trim() === targetSeason);
  if (!sheet) throw new Error('Sheet not found: ' + targetSeason);

  const roundNum = Number(payload.round);
  if (!roundNum || roundNum < 1 || roundNum > 18) {
    throw new Error('Please specify a valid War Round (1–18)');
  }
  const roundIdx = roundNum - 1;
  const winCol = 2 + (roundIdx * 2);  // Round 1 = Col B (2)
  const loseCol = 3 + (roundIdx * 2); // Round 1 = Col C (3)

  const lastRow = sheet.getLastRow();
  const colA = lastRow >= 4 ? sheet.getRange(4, 1, lastRow - 3, 1).getValues() : [];

  let sumRow = null;
  let guildRow = 37;
  let scoreRow = 38;
  const rowMap = {};

  colA.forEach((row, idx) => {
    const rowNum = 4 + idx;
    const val = String(row[0] || '').trim();
    if (!val) return;
    if (/^sum$/i.test(val) && sumRow === null) {
      sumRow = rowNum;
      return;
    }
    if (/^guild$/i.test(val)) {
      guildRow = rowNum;
      return;
    }
    if (/^score$/i.test(val)) {
      scoreRow = rowNum;
      return;
    }
    if (sumRow === null) {
      rowMap[val] = rowNum;
    }
  });

  if (typeof payload.sweepAll === 'boolean') {
    sheet.getRange(1, winCol).setValue(payload.sweepAll);
  }

  if (payload.enemyGuild && payload.enemyGuild.trim() !== '') {
    sheet.getRange(guildRow, winCol).setValue(payload.enemyGuild.trim());
  }
  if (payload.ourScore !== '' && payload.enemyScore !== '') {
    sheet.getRange(scoreRow, winCol).setValue(`${payload.ourScore} vs ${payload.enemyScore}`);
  }

  let updatedCount = 0;
  payload.records.forEach(rec => {
    const targetRow = rowMap[rec.ign];
    if (targetRow) {
      if (rec.isLeft) {
        sheet.getRange(targetRow, winCol).clearContent();
        sheet.getRange(targetRow, loseCol).clearContent();
      } else {
        writeStatCell(sheet.getRange(targetRow, winCol), rec.win);
        writeStatCell(sheet.getRange(targetRow, loseCol), rec.lose);
      }
      updatedCount++;
    }
  });

  return `Saved Guild War ${targetSeason} (Round ${roundNum}) for ${updatedCount} members!`;
}

function writeStatCell(range, rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) {
    range.clearContent();
    return;
  }
  const num = Math.trunc(Number(rawVal));
  if (isNaN(num) || num < 0 || num > 5) {
    throw new Error('Win/Lose values must be between 0 and 5');
  }
  range.setValue(num);
}