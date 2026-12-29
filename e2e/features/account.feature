Feature: Account security

  Scenario: Parent changes their password
    Given a parent is authenticated
    When the parent changes their password to "NewPassw0rd!2026"
    Then the old password no longer works
    And the parent can log in with the new password "NewPassw0rd!2026"