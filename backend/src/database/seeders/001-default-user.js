// The default owner ID comes from the approved V1 seed convention.
export async function up({ context: qi }) {
  await qi.bulkInsert('users', [{ id: 1, name: 'Default User' }], { ignoreDuplicates: true });
}

export async function down({ context: qi }) {
  // FK restrictions protect journeys belonging to this user.
  await qi.bulkDelete('users', { id: 1, name: 'Default User' });
}
