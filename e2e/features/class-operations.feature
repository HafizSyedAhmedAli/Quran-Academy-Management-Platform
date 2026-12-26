Feature: Class operations

  Scenario: Teacher runs a class and records the lesson
    Given a teacher is authenticated
    And a student named "Hassan Ali" has a class scheduled today
    When the teacher starts the class
    And the teacher ends the class marking the student "Present"
    And the teacher records the lesson with sabaq "Surah Al-Fatiha ayat 1 to 3" and homework "Revise ayat 1 to 3"
    Then the class shows attendance "PRESENT"
    And the lesson is saved with sabaq "Surah Al-Fatiha ayat 1 to 3"

  Scenario: Parent sees attendance and homework but not the teacher's behavior note
    Given a teacher is authenticated
    And a student named "Zara Khan" has a completed class with homework "Memorize ayat 4 to 7" and behavior note "Distracted by siblings"
    And a parent account is linked only to "Zara Khan"
    When the parent logs in
    And the parent opens the page for "Zara Khan"
    Then the parent sees attendance "Present" and homework "Memorize ayat 4 to 7"
    And the parent does not see "Distracted by siblings"