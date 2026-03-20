// Dialog screen - renders dialog scenes with typewriter text, portraits, choices
const DialogScreen = {
  // From payload
  landingParty: [],
  systemId: null,
  systemName: '',
  sceneId: null,
  threatLevel: 1,
  faction: 0,

  // Typewriter state
  displayText: '',
  targetText: '',
  typewriterPos: 0,
  typewriterSpeed: 40, // chars per second
  typewriterTimer: 0,
  isTyping: false,

  // UI state
  selectedChoice: 0,
  speakerName: '',
  speakerId: null,  // crew id for portrait
  time: 0,
  loading: true,
  sceneEnded: false,
  skillCheckResult: null, // { roll, modifier, total, dc, success }

  // Layout constants (computed from canvas size)
  _layout() {
    const W = CANVAS_W;
    const H = CANVAS_H;
    const pad = 40; // horizontal padding
    const contentW = Math.min(W - pad * 2, 880);
    const contentX = (W - contentW) / 2;
    return { W, H, pad, contentW, contentX };
  },

  enter(payload) {
    this.landingParty = payload?.landingParty || [];
    this.systemId = payload?.systemId || null;
    this.systemName = payload?.systemName || '';
    this.sceneId = payload?.sceneId || null;
    this.threatLevel = payload?.threatLevel || 1;
    this.faction = payload?.faction || 0;
    this.time = 0;
    this.loading = true;
    this.sceneEnded = false;
    this.skillCheckResult = null;
    this.selectedChoice = 0;
    this.speakerId = null;

    // Ensure dialog state is initialized
    if (!DialogEngine.state) DialogEngine.initState();

    // Wire landing party to dialog engine for skill checks
    DialogEngine.landingParty = this.landingParty;

    // Load the scene (async but handled via .then)
    if (this.sceneId) {
      DialogEngine.loadScene(this.sceneId).then(ok => {
        if (ok) {
          this._showCurrentNode();
        } else {
          this._proceedAfterDialog();
        }
        this.loading = false;
      }).catch(() => {
        this._proceedAfterDialog();
        this.loading = false;
      });
    } else {
      this.loading = false;
      this._proceedAfterDialog();
    }
  },

  update(dt) {
    this.time += dt;

    // Typewriter effect
    if (this.isTyping) {
      this.typewriterTimer += dt;
      const charsToAdd = Math.floor(this.typewriterTimer * this.typewriterSpeed);
      if (charsToAdd > 0) {
        this.typewriterTimer -= charsToAdd / this.typewriterSpeed;
        this.typewriterPos = Math.min(
          this.typewriterPos + charsToAdd, this.targetText.length
        );
        this.displayText = this.targetText.substring(0, this.typewriterPos);
        if (this.typewriterPos >= this.targetText.length) {
          this.isTyping = false;
        }
      }
    }
  },

  render(ctx) {
    const { W, H, contentW, contentX } = this._layout();

    // Background
    ctx.fillStyle = '#080818';
    ctx.fillRect(0, 0, W, H);

    if (this.loading) {
      ctx.font = '16px monospace';
      ctx.fillStyle = '#9ca3af';
      ctx.textAlign = 'center';
      ctx.fillText('Loading scene...', W / 2, H / 2);
      return;
    }

    // Header: location name + scene info
    this._drawHeader(ctx, W, contentX, contentW);

    // Landing party row
    this._drawPartyRow(ctx, W, contentX, contentW);

    // Speaker portrait + text box (side by side)
    this._drawDialogArea(ctx, W, H, contentX, contentW);

    // Choices or continue prompt
    if (!this.isTyping && DialogEngine.availableChoices.length > 0) {
      this._drawChoices(ctx, W, H, contentX, contentW);
    } else if (!this.isTyping && !this.sceneEnded &&
               DialogEngine.currentNode && !DialogEngine.currentNode.choices) {
      this._drawContinuePrompt(ctx, W, H);
    }

    // Overlays
    if (this.skillCheckResult) this._drawSkillCheckResult(ctx, W, H);
    if (this.sceneEnded) this._drawSceneEnd(ctx, W, H);
  },

  // --- Render sections ---

  _drawHeader(ctx, W, cX, cW) {
    // Dark header band
    ctx.fillStyle = '#0c0c20';
    ctx.fillRect(0, 0, W, 60);

    ctx.save();
    ctx.textAlign = 'center';

    // System name
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText(this.systemName || 'Unknown System', W / 2, 28);

    // Location
    if (DialogEngine.scene) {
      ctx.font = '11px monospace';
      ctx.fillStyle = '#6b7280';
      ctx.fillText(
        `Location: ${DialogEngine.scene.location || 'Unknown'}`,
        W / 2, 48
      );
    }

    ctx.restore();

    // Divider
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cX, 59);
    ctx.lineTo(cX + cW, 59);
    ctx.stroke();
  },

  _drawPartyRow(ctx, W, cX, cW) {
    if (this.landingParty.length === 0) return;

    const rowY = 100;
    const spacing = 70;
    const totalW = this.landingParty.length * spacing;
    const startX = W / 2 - totalW / 2 + spacing / 2;

    for (let i = 0; i < this.landingParty.length; i++) {
      const m = this.landingParty[i];
      const cx = startX + i * spacing;
      const isSpeaker = this.speakerId === m.id ||
        this.speakerName.toLowerCase().includes(m.name.toLowerCase());

      Portraits.drawWithLabel(ctx, m.id, m.name, cx, rowY, 44, {
        borderColor: isSpeaker ? '#e94560' : '#60a5fa',
        glow: isSpeaker ? '#e94560' : null,
        border: isSpeaker ? 3 : 1.5,
      });
    }
  },

  _drawDialogArea(ctx, W, H, cX, cW) {
    const areaY = 155;
    const portraitSize = 64;
    const portraitGap = 12;
    const hasPortrait = !!this.speakerId && Portraits.images[this.speakerId];
    const portraitOffset = hasPortrait ? portraitSize + portraitGap : 0;

    // Text box dimensions
    const boxY = areaY + 30;
    const boxX = cX + portraitOffset;
    const boxW = cW - portraitOffset;
    const boxH = 110;
    const textPad = 14;
    const textMaxW = boxW - textPad * 2;

    // Speaker name pill (above text box, aligned to box)
    if (this.speakerName) {
      ctx.save();
      ctx.font = 'bold 13px monospace';
      const pillW = ctx.measureText(this.speakerName).width + 24;

      ctx.fillStyle = 'rgba(233, 69, 96, 0.15)';
      ctx.beginPath();
      ctx.roundRect(boxX, areaY, pillW, 24, 3);
      ctx.fill();

      ctx.fillStyle = '#e94560';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.speakerName, boxX + 12, areaY + 12);
      ctx.restore();
    }

    // Portrait to the left of text box
    if (hasPortrait) {
      Portraits.draw(
        ctx, this.speakerId,
        cX + portraitSize / 2, boxY + boxH / 2,
        portraitSize, {
          borderColor: '#e94560',
          border: 2,
          glow: '#e94560',
        }
      );
    }

    // Text box background
    ctx.fillStyle = 'rgba(15, 15, 35, 0.9)';
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 4);
    ctx.fill();
    ctx.stroke();

    // Text with word wrapping — set font BEFORE measuring
    ctx.save();
    ctx.font = '13px monospace';
    ctx.fillStyle = '#d1d5db';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    this._drawWrappedText(
      ctx, this.displayText,
      boxX + textPad, boxY + textPad, textMaxW, 18
    );

    // Typing cursor
    if (this.isTyping) {
      const blink = Math.sin(this.time * 8) > 0;
      if (blink) {
        ctx.fillStyle = '#e94560';
        const lines = this._getWrappedLines(ctx, this.displayText, textMaxW);
        const lastLine = lines[lines.length - 1] || '';
        const lx = boxX + textPad + ctx.measureText(lastLine).width;
        const ly = boxY + textPad + (lines.length - 1) * 18;
        ctx.fillText('▌', lx, ly);
      }
    }
    ctx.restore();
  },

  _drawChoices(ctx, W, H, cX, cW) {
    const choices = DialogEngine.availableChoices;
    const startY = 310;
    const choiceH = 32;

    for (let i = 0; i < choices.length; i++) {
      const c = choices[i];
      const cy = startY + i * (choiceH + 4);
      const isSelected = i === this.selectedChoice;

      // Background
      ctx.fillStyle = isSelected
        ? 'rgba(233, 69, 96, 0.2)' : 'rgba(15, 15, 35, 0.6)';
      ctx.strokeStyle = isSelected ? '#e94560' : '#333';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cX, cy, cW, choiceH, 3);
      ctx.fill();
      ctx.stroke();

      // Number
      ctx.font = '11px monospace';
      ctx.fillStyle = isSelected ? '#e94560' : '#6b7280';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.`, cX + 10, cy + 20);

      // Text
      const text = c.text || '';
      if (text.startsWith('[Void Touched]') || text.startsWith('[Previous Loop]')) {
        ctx.fillStyle = '#c084fc';
      } else if (text.startsWith('[')) {
        ctx.fillStyle = '#60a5fa';
      } else {
        ctx.fillStyle = isSelected ? '#e0e0e0' : '#9ca3af';
      }
      ctx.font = '12px monospace';

      const maxTextW = cW - 100;
      let displayText = text;
      while (ctx.measureText(displayText).width > maxTextW && displayText.length > 3) {
        displayText = displayText.substring(0, displayText.length - 4) + '...';
      }
      ctx.fillText(displayText, cX + 30, cy + 20);

      // Skill check tag — show skill type and DC
      if (c.skill_check) {
        ctx.fillStyle = '#fb923c';
        ctx.font = '10px monospace';
        const skillLabel = (c.skill_check.type || 'check').toUpperCase().substring(0, 4);
        ctx.fillText(`${skillLabel} DC${c.skill_check.difficulty}`, cX + cW - 85, cy + 20);
      }

      // Selection arrow
      if (isSelected) {
        ctx.fillStyle = '#e94560';
        ctx.fillText('►', cX - 14, cy + 20);
      }
    }

    // Controls hint
    ctx.save();
    ctx.font = '10px monospace';
    ctx.fillStyle = '#4b5563';
    ctx.textAlign = 'center';
    ctx.fillText(
      '↑↓ Navigate  |  Enter/Number: Select  |  Esc: Skip',
      W / 2, H - 12
    );
    ctx.restore();
  },

  _drawContinuePrompt(ctx, W, H) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.font = '12px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.textAlign = 'center';
    ctx.fillText('Press Enter or Space to continue...', W / 2, 330);
    ctx.restore();
  },

  _drawSkillCheckResult(ctx, W, H) {
    const r = this.skillCheckResult;
    if (!r) return;

    const boxW = 320;
    const boxH = r.crewName ? 96 : 80;
    const boxX = (W - boxW) / 2;
    const boxY = 340;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.strokeStyle = r.success ? '#4ade80' : '#f87171';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    let yOff = boxY + 22;

    // Crew member name
    if (r.crewName) {
      ctx.font = '11px monospace';
      ctx.fillStyle = '#60a5fa';
      ctx.fillText(`${r.crewName} attempts the check...`, W / 2, yOff);
      yOff += 18;
    }

    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = r.success ? '#4ade80' : '#f87171';
    ctx.fillText(
      r.success ? 'CHECK PASSED!' : 'CHECK FAILED',
      W / 2, yOff
    );

    ctx.font = '12px monospace';
    ctx.fillStyle = '#d1d5db';
    ctx.fillText(
      `d20(${r.roll}) + ${r.modifier} = ${r.total}  vs  DC ${r.dc}`,
      W / 2, yOff + 22
    );

    // Show intel/loop bonuses if applicable
    const bonusParts = [];
    if (typeof DialogEngine !== 'undefined' && DialogEngine.state) {
      const intel = DialogEngine.state.resources?.intel || 0;
      const intelBonus = intel >= 6 ? 2 : intel >= 3 ? 1 : 0;
      if (intelBonus > 0) bonusParts.push(`Intel +${intelBonus}`);
      const loopBonus = Math.min(3, Math.floor((DialogEngine.state.loop_count || 0) / 5));
      if (loopBonus > 0) bonusParts.push(`Loop +${loopBonus}`);
    }
    if (bonusParts.length > 0) {
      ctx.font = '9px monospace';
      ctx.fillStyle = '#60a5fa';
      ctx.fillText(`(includes: ${bonusParts.join(', ')})`, W / 2, yOff + 36);
    }

    ctx.font = '10px monospace';
    ctx.fillStyle = '#6b7280';
    ctx.fillText('Press Enter to continue', W / 2, boxY + boxH - 10);
    ctx.restore();
  },

  _drawSceneEnd(ctx, W, H) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText('SCENE COMPLETE', W / 2, H / 2 - 20);

    ctx.font = '13px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText('Press Enter to continue to mission', W / 2, H / 2 + 10);

    ctx.font = '11px monospace';
    ctx.fillStyle = '#6b7280';
    ctx.fillText('Press Escape to return to star map', W / 2, H / 2 + 35);
    ctx.restore();
  },

  // --- Text Helpers ---

  _drawWrappedText(ctx, text, x, y, maxW, lineH) {
    const lines = this._getWrappedLines(ctx, text, maxW);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x, y + i * lineH);
    }
  },

  _getWrappedLines(ctx, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? currentLine + ' ' + word : word;
      if (ctx.measureText(testLine).width > maxW && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  },

  // --- Node Display ---

  _showCurrentNode() {
    const node = DialogEngine.currentNode;
    if (!node) return;

    // Format speaker name
    this.speakerName = this._formatSpeaker(node.speaker || '');

    // Try to find speaker's crew id for portrait
    this.speakerId = this._findSpeakerId(node.speaker || '');

    // Start typewriter
    this.targetText = node.text || '';
    this.displayText = '';
    this.typewriterPos = 0;
    this.typewriterTimer = 0;
    this.isTyping = true;
    this.selectedChoice = 0;
    this.skillCheckResult = null;
  },

  _formatSpeaker(speaker) {
    // "navigator_chen" → "Navigator Chen"
    return speaker.split('_').map(
      w => w.charAt(0).toUpperCase() + w.slice(1)
    ).join(' ');
  },

  _findSpeakerId(speaker) {
    // Try to match speaker string to a crew member id
    // e.g. "navigator_chen" → look for crew member named "Chen"
    if (!speaker) return null;
    const parts = speaker.toLowerCase().split('_');
    for (const m of this.landingParty) {
      if (parts.includes(m.name.toLowerCase()) || parts.includes(m.id)) {
        return m.id;
      }
    }
    // Also check full roster
    if (typeof CrewRoster !== 'undefined' && CrewRoster.members) {
      for (const m of CrewRoster.members) {
        if (parts.includes(m.name.toLowerCase()) || parts.includes(m.id)) {
          return m.id;
        }
      }
    }
    return null;
  },

  // --- Input ---

  handleKeyDown(e) {
    // Skill check result overlay — dismiss
    if (this.skillCheckResult) {
      if (e.key === 'Enter' || e.key === ' ') {
        this.skillCheckResult = null;
      }
      return;
    }

    // Scene ended
    if (this.sceneEnded) {
      if (e.key === 'Enter' || e.key === ' ') {
        this._proceedAfterDialog();
      } else if (e.key === 'Escape') {
        this._returnToStarMap();
      }
      return;
    }

    // Still typing — skip to end
    if (this.isTyping) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        this.typewriterPos = this.targetText.length;
        this.displayText = this.targetText;
        this.isTyping = false;
      }
      return;
    }

    const choices = DialogEngine.availableChoices;

    if (choices.length > 0) {
      if (e.key === 'ArrowUp' || e.key === 'w') {
        this.selectedChoice = (this.selectedChoice - 1 + choices.length) % choices.length;
        AudioManager.playSFX('menu_beep');
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        this.selectedChoice = (this.selectedChoice + 1) % choices.length;
        AudioManager.playSFX('menu_beep');
      } else if (e.key === 'Enter' || e.key === ' ') {
        AudioManager.playSFX('menu_select');
        this._makeChoice(this.selectedChoice);
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key) - 1;
        if (idx < choices.length) {
          AudioManager.playSFX('menu_select');
          this._makeChoice(idx);
        }
      }
    } else {
      if (e.key === 'Enter' || e.key === ' ') {
        const continued = DialogEngine.advance();
        if (continued) {
          this._showCurrentNode();
        } else {
          this.sceneEnded = true;
        }
      }
    }

    if (e.key === 'Escape') {
      this._returnToStarMap();
    }
  },

  handleClick(mx, my) {
    if (this.skillCheckResult) { this.skillCheckResult = null; return; }
    if (this.sceneEnded) { this._proceedAfterDialog(); return; }

    if (this.isTyping) {
      this.typewriterPos = this.targetText.length;
      this.displayText = this.targetText;
      this.isTyping = false;
      return;
    }

    // Click on choices
    const { contentW, contentX } = this._layout();
    const choices = DialogEngine.availableChoices;
    const startY = 310;
    const choiceH = 32;

    for (let i = 0; i < choices.length; i++) {
      const cy = startY + i * (choiceH + 4);
      if (mx >= contentX && mx <= contentX + contentW &&
          my >= cy && my <= cy + choiceH) {
        AudioManager.playSFX('menu_select');
        this._makeChoice(i);
        return;
      }
    }

    // Click to advance (no choices)
    if (choices.length === 0) {
      const continued = DialogEngine.advance();
      if (continued) {
        this._showCurrentNode();
      } else {
        this.sceneEnded = true;
      }
    }
  },

  handleMouseMove(mx, my) {
    const { contentW, contentX } = this._layout();
    const choices = DialogEngine.availableChoices;
    const startY = 310;
    const choiceH = 32;

    for (let i = 0; i < choices.length; i++) {
      const cy = startY + i * (choiceH + 4);
      if (mx >= contentX && mx <= contentX + contentW &&
          my >= cy && my <= cy + choiceH) {
        this.selectedChoice = i;
        return;
      }
    }
  },

  _makeChoice(index) {
    const choice = DialogEngine.availableChoices[index];
    if (!choice) return;

    let skillResult = null;
    if (choice.skill_check) {
      skillResult = DialogEngine._resolveSkillCheck(choice.skill_check);
      this.skillCheckResult = skillResult;
      DialogEngine._setCounter('last_skill_check_result', skillResult.success ? 1 : 0);
      DialogEngine._setCounter('last_skill_roll', skillResult.roll);
    }

    if (choice.effects) {
      DialogEngine._processEffects(choice.effects);
    }

    if (choice.next) {
      // If skill check failed, try the _fail variant of the target node
      let targetNode = choice.next;
      if (skillResult && !skillResult.success) {
        const failId = choice.next.replace('_success', '_fail');
        const failNode = DialogEngine.scene?.nodes?.find(n => n.id === failId);
        if (failNode && failId !== choice.next) {
          targetNode = failId;
        }
      }

      // Save skill check result before advancing (showCurrentNode clears it)
      const savedResult = this.skillCheckResult;
      const continued = DialogEngine.advanceToNode(targetNode);
      if (continued) {
        this._showCurrentNode();
      } else {
        this.sceneEnded = true;
      }
      // Restore skill check result so overlay shows
      if (savedResult) this.skillCheckResult = savedResult;
    }
  },

  _proceedAfterDialog() {
    if (this.systemId && typeof StarMap !== 'undefined') {
      StarMap.visited.add(this.systemId);
      StarMap.currentSystem = this.systemId;
      StarMap._applyProgression();
    }

    // Route to exploration (if available), then combat
    const targetState = typeof ExplorationScreen !== 'undefined'
      ? GameState.EXPLORATION
      : GameState.COMBAT;

    GameController.go(targetState, {
      landingParty: this.landingParty,
      systemId: this.systemId,
      systemName: this.systemName,
      threatLevel: this.threatLevel,
      faction: this.faction,
    });
  },

  _returnToStarMap() {
    if (this.systemId && typeof StarMap !== 'undefined') {
      StarMap.visited.add(this.systemId);
      StarMap.currentSystem = this.systemId;
      StarMap._applyProgression();
    }
    GameController.go(GameState.STARMAP);
  },
};
