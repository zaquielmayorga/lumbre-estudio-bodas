(() => {
  const form = document.querySelector('#consulta');
  const fields = document.querySelector('#consulta-fields');
  const result = document.querySelector('#consulta-resultado');
  const summary = document.querySelector('#consulta-texto');
  const status = document.querySelector('#consulta-estado');
  const edit = document.querySelector('#consulta-editar');
  const copy = document.querySelector('#consulta-copiar');
  const dateInput = form.elements.fecha;
  const requiredText = [form.elements.nombres, form.elements.lugar];
  const localDate = new Date();
  const localMonth = String(localDate.getMonth() + 1).padStart(2, '0');
  const localDay = String(localDate.getDate()).padStart(2, '0');
  const spanishDate = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' });

  dateInput.min = `${localDate.getFullYear()}-${localMonth}-${localDay}`;
  requiredText.forEach(input => {
    input.addEventListener('input', () => input.setCustomValidity(''));
  });

  form.addEventListener('submit', event => {
    event.preventDefault();

    requiredText.forEach(input => input.setCustomValidity(input.value.trim() ? '' : 'Completa este campo.'));
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const date = data.get('fecha');
    const notes = data.get('notas').trim();
    const dateLabel = date ? spanishDate.format(new Date(`${date}T00:00:00Z`)) : 'Por definir';
    const lines = [
      'Hola, nos gustaría consultar disponibilidad para el reportaje de nuestra boda.',
      '',
      `Nombres: ${data.get('nombres').trim()}`,
      `Fecha prevista: ${dateLabel}`,
      `Lugar o municipio: ${data.get('lugar').trim()}`,
      `Cobertura: ${data.get('cobertura')}`
    ];
    if (notes) lines.push('', notes);
    lines.push('', '¡Gracias!');

    summary.value = lines.join('\n');
    status.textContent = '';
    form.hidden = true;
    result.hidden = false;
    document.querySelector('#resultado-titulo').focus();
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(summary.value);
      status.textContent = 'Consulta copiada.';
    } catch {
      summary.focus();
      summary.select();
      status.textContent = 'El texto está seleccionado. Usa la opción de copiar de tu dispositivo.';
    }
  });

  edit.addEventListener('click', () => {
    result.hidden = true;
    form.hidden = false;
    form.elements.nombres.focus();
  });

  fields.disabled = false;
})();
