let entries = [];
const pendingReviewIds = new Set();
const pendingReviews = new Map();

async function loadEntries() {
  try {
    const response = await fetch('/api/entries');

    if (!response.ok) {
      throw new Error('Unable to load entries.');
    }

    const data = await response.json();
    entries = Array.isArray(data) ? data : [];
    renderEntries();
  } catch (error) {
    entries = [];
    renderEntries();

    const entriesList = document.getElementById('entries-list');
    const loadError = document.createElement('p');
    loadError.className = 'empty-state';
    loadError.textContent = "Couldn't load entries. Check that the Flask server is running.";
    entriesList.replaceChildren(loadError);
  }
}

function renderStats() {
  const totalEntries = document.getElementById('total-entries');
  const solveRate = document.getElementById('solve-rate');
  const averageTime = document.getElementById('average-time');
  const entryCount = document.getElementById('entry-count');

  totalEntries.textContent = String(entries.length);
  entryCount.textContent = `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`;

  if (entries.length === 0) {
    solveRate.textContent = '—';
    averageTime.textContent = '—';
    return;
  }

  const solvedEntries = entries.filter((entry) => entry.result === 'Solved').length;
  const totalTime = entries.reduce((sum, entry) => sum + Number(entry.time_minutes), 0);
  solveRate.textContent = `${Math.round((solvedEntries / entries.length) * 100)}%`;
  averageTime.textContent = String(Math.round(totalTime / entries.length));
}

function createAiSummary(review) {
  const aiSummary = document.createElement('section');
  aiSummary.className = 'ai-summary';

  const aiHeading = document.createElement('h4');
  aiHeading.textContent = 'AI review';
  aiSummary.append(aiHeading);

  const aiFields = document.createElement('dl');
  aiFields.className = 'ai-fields';
  [
    ['Key concept', review.key_concept],
    ['Knowledge gap', review.knowledge_gap],
    ['Takeaway', review.takeaway],
    ['Area for review', review.area_for_review]
  ].forEach(([label, value]) => {
    const aiField = document.createElement('div');
    aiField.className = 'ai-field';
    const fieldLabel = document.createElement('dt');
    fieldLabel.textContent = label;
    const fieldValue = document.createElement('dd');
    fieldValue.textContent = value;
    aiField.append(fieldLabel, fieldValue);
    aiFields.append(aiField);
  });

  aiSummary.append(aiFields);
  return aiSummary;
}

function createAiPreview(review) {
  const preview = createAiSummary(review);
  const previewNote = document.createElement('p');
  previewNote.className = 'ai-preview-note';
  previewNote.textContent = 'Preview. Not saved yet.';

  const previewActions = document.createElement('div');
  previewActions.className = 'ai-preview-actions';
  const saveButton = document.createElement('button');
  saveButton.className = 'button button-primary';
  saveButton.type = 'button';
  saveButton.dataset.action = 'save-review';
  saveButton.textContent = 'Save review';
  const discardButton = document.createElement('button');
  discardButton.className = 'button button-secondary';
  discardButton.type = 'button';
  discardButton.dataset.action = 'discard-review';
  discardButton.textContent = 'Discard';
  previewActions.append(saveButton, discardButton);

  preview.append(previewNote, previewActions);
  return preview;
}

function showCardError(card, message) {
  let cardError = card.querySelector('.card-error');
  if (!cardError) {
    cardError = document.createElement('p');
    cardError.className = 'card-error';
    cardError.setAttribute('aria-live', 'polite');
    card.append(cardError);
  }
  cardError.textContent = message;
}

function clearCardError(card) {
  const cardError = card.querySelector('.card-error');
  if (cardError) {
    cardError.remove();
  }
}

function createCard(entry) {
  const card = document.createElement('article');
  const reviewLoading = pendingReviewIds.has(entry.id);
  const reviewPreview = pendingReviews.has(entry.id);
  const hasApproach = Boolean(entry.approach && entry.approach.trim());
  card.className = 'card';
  card.dataset.id = String(entry.id);
  card.dataset.result = entry.result;
  card.dataset.difficulty = entry.difficulty;
  card.dataset.aiState = reviewLoading
    ? 'loading'
    : reviewPreview
      ? 'preview'
      : entry.ai_review
        ? 'done'
        : 'none';

  const cardHeader = document.createElement('div');
  cardHeader.className = 'card-header';
  const headingGroup = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = entry.problem_name;
  headingGroup.append(title);

  const source = document.createElement('p');
  source.className = 'card-source';
  source.textContent = entry.source;
  headingGroup.append(source);

  if (entry.topic) {
    const topic = document.createElement('p');
    topic.className = 'card-topic';
    topic.textContent = entry.topic;
    headingGroup.append(topic);
  }

  const badges = document.createElement('div');
  badges.className = 'badges';
  const resultBadge = document.createElement('span');
  resultBadge.className = 'badge badge-result';
  resultBadge.textContent = entry.result;
  const difficultyBadge = document.createElement('span');
  difficultyBadge.className = 'badge badge-difficulty';
  difficultyBadge.textContent = entry.difficulty;
  badges.append(resultBadge, difficultyBadge);
  cardHeader.append(headingGroup, badges);
  card.append(cardHeader);

  const cardMeta = document.createElement('div');
  cardMeta.className = 'card-meta';
  const time = document.createElement('span');
  time.textContent = `${entry.time_minutes} minutes`;
  const date = document.createElement('time');
  date.className = 'card-date';
  date.dateTime = entry.created_at;
  date.textContent = new Date(entry.created_at).toLocaleDateString();
  cardMeta.append(time, date);
  card.append(cardMeta);

  [
    ['Approach', entry.approach],
    ['Struggles', entry.struggles]
  ].forEach(([label, value]) => {
    if (!value) {
      return;
    }

    const copyBlock = document.createElement('div');
    copyBlock.className = 'card-copy-block';
    const copyLabel = document.createElement('span');
    copyLabel.className = 'card-copy-label';
    copyLabel.textContent = label;
    const copy = document.createElement('p');
    copy.className = 'card-copy';
    copy.textContent = value;
    copyBlock.append(copyLabel, copy);
    card.append(copyBlock);
  });

  if (reviewPreview) {
    card.append(createAiPreview(pendingReviews.get(entry.id)));
  } else if (entry.ai_review) {
    card.append(createAiSummary(entry.ai_review));
  } else {
    const aiEmpty = document.createElement('p');
    aiEmpty.className = 'ai-empty';
    aiEmpty.textContent = 'No AI review yet. Send this entry to get a structured summary.';
    card.append(aiEmpty);
  }

  const cardFooter = document.createElement('div');
  cardFooter.className = 'card-footer';
  const cardActions = document.createElement('div');
  cardActions.className = 'card-actions';

  const editButton = document.createElement('button');
  editButton.className = 'button button-secondary';
  editButton.type = 'button';
  editButton.dataset.action = 'edit';
  editButton.textContent = 'Edit';

  const deleteButton = document.createElement('button');
  deleteButton.className = 'button button-secondary';
  deleteButton.type = 'button';
  deleteButton.dataset.action = 'delete';
  deleteButton.textContent = 'Delete';

  const aiButton = document.createElement('button');
  aiButton.className = 'button button-primary';
  aiButton.type = 'button';
  aiButton.dataset.action = 'ai';
  aiButton.textContent = reviewLoading
    ? 'AI is thinking...'
    : entry.ai_review
      ? 'Re-run review'
      : 'Send to AI';
  aiButton.disabled = reviewLoading || reviewPreview || !hasApproach;
  cardActions.append(editButton, deleteButton, aiButton);
  cardFooter.append(cardActions);

  if (!hasApproach) {
    const aiHint = document.createElement('p');
    aiHint.className = 'ai-hint';
    aiHint.textContent = 'Add approach text to enable AI review.';
    cardFooter.append(aiHint);
  }

  card.append(cardFooter);
  return card;
}

function renderEntries() {
  const entriesList = document.getElementById('entries-list');
  renderStats();

  if (entries.length === 0) {
    const emptyState = document.createElement('p');
    emptyState.className = 'empty-state';
    emptyState.textContent = 'No entries yet. Add your first reflection using the form.';
    entriesList.replaceChildren(emptyState);
    return;
  }

  entriesList.replaceChildren();
  entries.forEach((entry) => entriesList.append(createCard(entry)));
}

const reflectionForm = document.getElementById('reflection-form');
const requiredFieldIds = ['problem-name', 'source', 'difficulty', 'result', 'time-minutes'];

function clearFieldError(field) {
  const error = document.getElementById(`${field.id}-error`);
  error.textContent = '';
}

function validateField(field) {
  const error = document.getElementById(`${field.id}-error`);
  const value = field.value.trim();
  let message = '';

  if (field.id === 'time-minutes') {
    const time = Number(value);
    if (!value || !Number.isInteger(time) || time < 1 || time > 600) {
      message = 'Time must be a whole number from 1 to 600.';
    }
  } else if (!value) {
    message = `${field.labels[0].textContent.replace(' *', '')} is required.`;
  }

  error.textContent = message;
  return message === '';
}

requiredFieldIds.forEach((fieldId) => {
  const field = document.getElementById(fieldId);
  field.addEventListener('input', () => clearFieldError(field));
  field.addEventListener('change', () => clearFieldError(field));
});

reflectionForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const fields = requiredFieldIds.map((fieldId) => document.getElementById(fieldId));
  let isValid = true;
  fields.forEach((field) => {
    if (!validateField(field)) {
      isValid = false;
    }
  });
  if (!isValid) {
    return;
  }

  const values = {
    problem_name: document.getElementById('problem-name').value.trim(),
    source: document.getElementById('source').value,
    topic: document.getElementById('topic').value.trim(),
    difficulty: document.getElementById('difficulty').value,
    result: document.getElementById('result').value,
    time_minutes: Number(document.getElementById('time-minutes').value),
    approach: document.getElementById('approach').value.trim(),
    struggles: document.getElementById('struggles').value.trim()
  };

  const isEdit = reflectionForm.dataset.mode === 'edit';
  const editId = reflectionForm.dataset.editId;
  const endpoint = isEdit ? `/api/entries/${editId}` : '/api/entries';

  try {
    const response = await fetch(endpoint, {
      method: isEdit ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(values)
    });

    let body = {};
    try {
      body = await response.json();
    } catch (error) {
      body = {};
    }

    if (response.status === 400) {
      const fieldErrorIds = {
        problem_name: 'problem-name-error',
        source: 'source-error',
        difficulty: 'difficulty-error',
        result: 'result-error',
        time_minutes: 'time-minutes-error'
      };
      const fieldsWithErrors = body.fields && typeof body.fields === 'object'
        ? body.fields
        : {};
      Object.entries(fieldsWithErrors).forEach(([fieldName, message]) => {
        const fieldErrorId = fieldErrorIds[fieldName];
        if (fieldErrorId) {
          document.getElementById(fieldErrorId).textContent = message;
        }
      });

      const otherFieldErrors = Object.entries(fieldsWithErrors)
        .filter(([fieldName]) => !fieldErrorIds[fieldName])
        .map(([, message]) => message);
      const formError = document.getElementById('form-error');
      formError.textContent = [body.error, ...otherFieldErrors]
        .filter(Boolean)
        .join(' ') || 'Unable to save entry.';
      return;
    }

    if (response.status === 404 && isEdit) {
      entries = entries.filter((item) => String(item.id) !== editId);
      resetFormToAddMode();
      document.getElementById('form-error').textContent = body.error || 'Entry not found.';
      renderEntries();
      return;
    }

    if (!response.ok) {
      document.getElementById('form-error').textContent = body.error || 'Unable to save entry.';
      return;
    }

    if (isEdit) {
      const entryIndex = entries.findIndex((item) => String(item.id) === editId);
      if (entryIndex !== -1) {
        entries[entryIndex] = body;
      }
    } else {
      entries.push(body);
    }

    resetFormToAddMode();
    renderEntries();
  } catch (error) {
    document.getElementById('form-error').textContent =
      "Couldn't save entry. Check that the Flask server is running.";
  }
});

function resetFormToAddMode() {
  reflectionForm.reset();
  reflectionForm.dataset.mode = 'add';
  delete reflectionForm.dataset.editId;
  document.getElementById('submit-entry').textContent = 'Add entry';
  document.getElementById('cancel-edit').hidden = true;
  requiredFieldIds.forEach((fieldId) => {
    clearFieldError(document.getElementById(fieldId));
  });
  document.getElementById('form-error').textContent = '';
}

function fillFormForEdit(entry) {
  reflectionForm.dataset.mode = 'edit';
  reflectionForm.dataset.editId = String(entry.id);
  document.getElementById('problem-name').value = entry.problem_name;
  document.getElementById('source').value = entry.source;
  document.getElementById('topic').value = entry.topic;
  document.getElementById('difficulty').value = entry.difficulty;
  document.getElementById('result').value = entry.result;
  document.getElementById('time-minutes').value = entry.time_minutes;
  document.getElementById('approach').value = entry.approach;
  document.getElementById('struggles').value = entry.struggles;
  document.getElementById('submit-entry').textContent = 'Save changes';
  document.getElementById('cancel-edit').hidden = false;
  requiredFieldIds.forEach((fieldId) => {
    clearFieldError(document.getElementById(fieldId));
  });
  document.getElementById('problem-name').focus();
}

document.getElementById('cancel-edit').addEventListener('click', resetFormToAddMode);

async function requestAiReview(entry) {
  let response;
  try {
    response = await fetch(`/api/entries/${entry.id}/review`, {
      method: 'POST'
    });
  } catch (error) {
    throw new Error("Couldn't reach the server. Check that Flask is running.");
  }

  let body = {};
  try {
    body = await response.json();
  } catch (error) {
    body = {};
  }

  if (response.status !== 200) {
    throw new Error(body.error || 'Unable to request AI review.');
  }
  return body;
}

async function saveReview(id, review) {
  let response;
  try {
    response = await fetch(`/api/entries/${id}/review`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(review)
    });
  } catch (error) {
    throw new Error("Couldn't reach the server. Check that Flask is running.");
  }

  let body = {};
  try {
    body = await response.json();
  } catch (error) {
    body = {};
  }

  if (response.status !== 200) {
    throw new Error(body.error || 'Unable to save AI review.');
  }
  return body;
}

document.getElementById('entries-list').addEventListener('click', async (event) => {
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) {
    return;
  }

  const card = actionButton.closest('.card');
  if (!card) {
    return;
  }

  const entry = entries.find((item) => String(item.id) === card.dataset.id);
  if (!entry) {
    return;
  }

  if (actionButton.dataset.action === 'edit') {
    if (pendingReviews.delete(entry.id)) {
      renderEntries();
    }
    fillFormForEdit(entry);
    return;
  }

  if (actionButton.dataset.action === 'ai') {
    if (
      pendingReviewIds.has(entry.id)
      || pendingReviews.has(entry.id)
      || !entry.approach
      || entry.approach.trim() === ''
    ) {
      return;
    }

    pendingReviewIds.add(entry.id);
    card.dataset.aiState = 'loading';
    actionButton.disabled = true;
    actionButton.textContent = 'AI is thinking...';
    clearCardError(card);

    try {
      const review = await requestAiReview(entry);
      pendingReviewIds.delete(entry.id);
      const entryIndex = entries.findIndex((item) => String(item.id) === String(entry.id));
      if (entryIndex === -1) {
        return;
      }

      pendingReviews.set(entry.id, review);
      renderEntries();
    } catch (error) {
      pendingReviewIds.delete(entry.id);
      if (entries.includes(entry)) {
        card.dataset.aiState = entry.ai_review ? 'done' : 'none';
        actionButton.disabled = !entry.approach || entry.approach.trim() === '';
        actionButton.textContent = entry.ai_review ? 'Re-run review' : 'Send to AI';
        showCardError(
          card,
          error instanceof Error
            ? error.message
            : 'Unable to request AI review.'
        );
      }
    }
    return;
  }

  if (actionButton.dataset.action === 'save-review') {
    const review = pendingReviews.get(entry.id);
    if (!review) {
      return;
    }

    const previewActions = card.querySelectorAll(
      '[data-action="save-review"], [data-action="discard-review"]'
    );
    previewActions.forEach((button) => {
      button.disabled = true;
    });
    clearCardError(card);

    try {
      const updatedEntry = await saveReview(entry.id, review);
      const entryIndex = entries.findIndex((item) => String(item.id) === String(entry.id));
      pendingReviews.delete(entry.id);
      if (entryIndex === -1) {
        renderEntries();
        return;
      }

      entries[entryIndex] = updatedEntry;
      renderEntries();
    } catch (error) {
      if (entries.includes(entry)) {
        previewActions.forEach((button) => {
          button.disabled = false;
        });
        showCardError(
          card,
          error instanceof Error ? error.message : 'Unable to save AI review.'
        );
      }
    }
    return;
  }

  if (actionButton.dataset.action === 'discard-review') {
    pendingReviews.delete(entry.id);
    renderEntries();
    return;
  }

  if (actionButton.dataset.action === 'delete') {
    const confirmed = window.confirm(`Delete the reflection for "${entry.problem_name}"?`);
    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(`/api/entries/${entry.id}`, {
        method: 'DELETE'
      });

      let body = {};
      if (response.status !== 204) {
        try {
          body = await response.json();
        } catch (error) {
          body = {};
        }
      }

      if (response.status === 204 || response.status === 404) {
        entries = entries.filter((item) => String(item.id) !== String(entry.id));
        pendingReviews.delete(entry.id);
        pendingReviewIds.delete(entry.id);
        if (reflectionForm.dataset.editId === String(entry.id)) {
          resetFormToAddMode();
        }
        renderEntries();
        return;
      }

      document.getElementById('form-error').textContent =
        body.error || 'Unable to delete entry.';
    } catch (error) {
      document.getElementById('form-error').textContent =
        "Couldn't delete entry. Check that the Flask server is running.";
    }
  }
});

loadEntries();
