Feature: Student profile

  Scenario: Teacher records a student's class level
    Given a teacher is authenticated
    And a student named "Nadia Farooq" exists
    When the teacher sets the class level of "Nadia Farooq" to "Grade 5"
    Then the class level of "Nadia Farooq" is "Grade 5"