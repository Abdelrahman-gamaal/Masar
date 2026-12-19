import pkg from 'sequelize';
const { DataTypes, literal } = pkg;

export const tableOptions = {
  engine: 'InnoDB',
  charset: 'utf8mb4',
  collate: 'utf8mb4_0900_ai_ci'
};

export const id = () => ({
  type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false
});

export const timestamps = () => ({
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: literal('CURRENT_TIMESTAMP') },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') }
});

export function fk(queryInterface, table, field, target, name, actions = {}) {
  return queryInterface.addConstraint(table, {
    fields: [field],
    type: 'foreign key',
    name,
    references: { table: target, field: 'id' },
    ...actions
  });
}
