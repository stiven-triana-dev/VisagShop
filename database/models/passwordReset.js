'use strict';
module.exports = (sequelize, DataTypes) => {
  const PasswordReset = sequelize.define(
    'PasswordReset',
    {
      tokenHash: { type: DataTypes.CHAR(64), primaryKey: true },
      userId: { type: DataTypes.UUID, allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
    },
    {
      tableName: 'password_resets',
      updatedAt: false,
      indexes: [{ name: 'password_resets_user_idx', fields: ['user_id'] }],
    },
  );

  PasswordReset.associate = (models) => {
    PasswordReset.belongsTo(models.User, {
      as: 'user',
      foreignKey: 'userId',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });
  };
  return PasswordReset;
};
